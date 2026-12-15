from decimal import Decimal
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import IntegrityError, transaction
from django.db.models import Q
from django.shortcuts import get_object_or_404
from rest_framework import generics, permissions, status
from rest_framework.exceptions import AuthenticationFailed, PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import CustomerFeedback, Order, Payment
from .payment_gateway import PaymentGatewayService
from .serializers import (
    CustomerFeedbackSerializer,
    FinalPaymentCompleteSerializer,
    OrderCreateSerializer,
    OrderSerializer,
    OrderStatusUpdateSerializer,
    PaymentInitiateSerializer,
    PaymentSerializer,
    PaymentWebhookSerializer,
)


def get_accessible_orders(user):
    if user.is_staff or user.is_superuser:
        return Order.objects.all()
    return Order.objects.filter(Q(customer=user) | Q(store__owner=user)).distinct()


class OrderListCreateView(generics.ListCreateAPIView):
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return (
            get_accessible_orders(self.request.user)
            .select_related("customer", "store")
            .prefetch_related("items__menu_item", "payments", "feedback")
            .order_by("-created_at")
        )

    def get_serializer_class(self):
        if self.request.method == "POST":
            return OrderCreateSerializer
        return OrderSerializer

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        order = serializer.save()
        output = OrderSerializer(order, context={"request": request}).data
        return Response(
            {
                "message": "Order placed successfully. Please complete 50% advance payment to confirm.",
                "order": output,
            },
            status=status.HTTP_201_CREATED,
        )


class OrderDetailView(generics.RetrieveAPIView):
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = OrderSerializer

    def get_queryset(self):
        return (
            get_accessible_orders(self.request.user)
            .select_related("customer", "store")
            .prefetch_related("items__menu_item", "payments", "feedback")
        )


class OrderStatusUpdateView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def patch(self, request, pk):
        order = get_object_or_404(Order.objects.select_related("store"), pk=pk)
        serializer = OrderStatusUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        new_status = serializer.validated_data["status"]
        try:
            order.transition_status(new_status=new_status, user=request.user)
        except PermissionError as exc:
            raise PermissionDenied(str(exc))
        except DjangoValidationError as exc:
            raise ValidationError({"status": exc.messages})

        response_data = {
            "message": f"Order status updated to '{order.get_status_display()}'.",
            "order": OrderSerializer(order, context={"request": request}).data,
        }
        if order.has_unsettled_payment_on_cancel:
            response_data["payment_notice"] = (
                f"Order cancelled with {order.paid_amount} BDT verified advance payment recorded for settlement."
            )

        return Response(response_data, status=status.HTTP_200_OK)


class PaymentInitiateView(APIView):
    """
    Initiates a gateway-independent PENDING payment and prevents duplicate pending payments
    for the same order and payment_type.
    """

    permission_classes = [permissions.IsAuthenticated]

    @transaction.atomic
    def post(self, request, pk):
        order = get_object_or_404(
            Order.objects.select_for_update().select_related("store", "customer"),
            pk=pk,
        )

        if order.customer_id != request.user.id and not (request.user.is_staff or request.user.is_superuser):
            raise PermissionDenied("Only the customer who placed this order can initiate payment.")

        if order.status == Order.Status.CANCELLED:
            raise ValidationError({"detail": "Cannot initiate payment for a cancelled order."})

        serializer = PaymentInitiateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        payment_type = serializer.validated_data["payment_type"]
        payment_method = serializer.validated_data.get("payment_method", order.payment_method)
        gateway_name = serializer.validated_data.get("gateway_name", "generic_gateway")

        if payment_type == Payment.PaymentType.ADVANCE:
            if order.payment_status in [Order.PaymentStatus.PARTIAL, Order.PaymentStatus.PAID]:
                raise ValidationError({"detail": "50% advance payment is already verified."})
            amount = order.advance_amount
        else:
            if order.payment_status == Order.PaymentStatus.UNPAID:
                raise ValidationError({"detail": "50% advance payment must be verified first."})
            if order.payment_status == Order.PaymentStatus.PAID:
                raise ValidationError({"detail": "Order is already fully paid."})
            amount = order.due_amount

        if amount <= Decimal("0.00"):
            raise ValidationError({"detail": "No payable amount remaining for this payment type."})

        # Prevent duplicate PENDING payment records for the same order & payment_type
        existing_pending = (
            Payment.objects.select_for_update()
            .filter(
                order=order,
                payment_type=payment_type,
                payment_status=Payment.Status.PENDING,
            )
            .order_by("-payment_date")
            .first()
        )
        if existing_pending:
            raise ValidationError(
                {
                    "detail": f"A pending {payment_type} payment already exists for this order.",
                    "transaction_id": existing_pending.transaction_id,
                }
            )

        try:
            payment = Payment.objects.create(
                order=order,
                payment_type=payment_type,
                amount=amount,
                payment_method=payment_method,
                gateway_name=gateway_name,
                payment_status=Payment.Status.PENDING,
            )
        except DjangoValidationError as exc:
            raise ValidationError({"detail": exc.messages})

        return Response(
            {
                "message": "Payment initiated. Awaiting gateway verification callback.",
                "payment": PaymentGatewayService.build_initiation_response(payment),
            },
            status=status.HTTP_201_CREATED,
        )


class PaymentWebhookVerifyView(APIView):
    """
    Gateway-independent webhook/callback endpoint with fail-closed HMAC-SHA256 signature verification,
    duplicate transaction prevention, strict amount validation, and failed payment handling.
    """

    permission_classes = [permissions.AllowAny]

    @transaction.atomic
    def post(self, request):
        provided_sig = request.headers.get("X-Payment-Signature", "")
        if not PaymentGatewayService.verify_signature(request.data, provided_sig):
            raise AuthenticationFailed("Invalid or missing gateway webhook signature.")

        serializer = PaymentWebhookSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        txn_id = serializer.validated_data["transaction_id"].strip()
        order_id = serializer.validated_data["order_id"]
        paid_amount = serializer.validated_data["amount"]
        gateway_status = serializer.validated_data["status"]
        gateway_name = serializer.validated_data.get("gateway_name", "generic_gateway")

        payment = Payment.objects.select_for_update().filter(transaction_id=txn_id).first()
        if not payment:
            raise ValidationError({"transaction_id": f"Unknown transaction ID '{txn_id}'."})

        if payment.order_id != order_id:
            raise ValidationError({"order_id": "Transaction ID does not match the specified order."})

        # Duplicate Transaction Prevention
        if payment.payment_status == Payment.Status.VERIFIED:
            raise ValidationError(
                {"transaction_id": f"Duplicate transaction '{txn_id}' has already been verified."}
            )

        if gateway_status == "FAILED":
            payment.payment_status = Payment.Status.FAILED
            payment.gateway_name = gateway_name
            payment.gateway_response = dict(request.data)
            payment.save(update_fields=["payment_status", "gateway_name", "gateway_response"])
            return Response(
                {
                    "message": "Payment failed. Order remains unconfirmed until valid payment is verified.",
                    "payment": PaymentSerializer(payment).data,
                },
                status=status.HTTP_200_OK,
            )

        if Decimal(str(paid_amount)) != Decimal(str(payment.amount)):
            raise ValidationError(
                {"amount": f"Amount mismatch. Expected {payment.amount} BDT, received {paid_amount} BDT."}
            )

        try:
            payment.payment_status = Payment.Status.VERIFIED
            payment.gateway_name = gateway_name
            payment.gateway_response = dict(request.data)
            payment.save()
        except (DjangoValidationError, IntegrityError) as exc:
            raise ValidationError({"detail": str(exc)})

        order = payment.order
        order.refresh_from_db()
        return Response(
            {
                "message": "Gateway payment verified successfully.",
                "payment": PaymentSerializer(payment).data,
                "order": OrderSerializer(order).data,
            },
            status=status.HTTP_200_OK,
        )


class PaymentHistoryView(generics.ListAPIView):
    """Lists all payment attempts (pending, verified, failed) for an accessible order."""

    permission_classes = [permissions.IsAuthenticated]
    serializer_class = PaymentSerializer

    def get_queryset(self):
        order = get_object_or_404(
            get_accessible_orders(self.request.user),
            pk=self.kwargs["pk"],
        )
        return order.payments.all().order_by("-payment_date")


class FinalPaymentCompleteView(APIView):
    """
    Records remaining 50% balance payment collected at Pickup/Delivery by the authorized Store Owner.
    """

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        order = get_object_or_404(Order.objects.select_related("store", "customer"), pk=pk)

        is_owner = getattr(order.store, "owner_id", None) == request.user.id
        if not (is_owner or request.user.is_staff or request.user.is_superuser):
            raise PermissionDenied("Only the authorized store owner can record on-site balance payment.")

        if order.status == Order.Status.CANCELLED:
            raise ValidationError({"detail": "Cannot record payment for a cancelled order."})

        if order.payment_status == Order.PaymentStatus.UNPAID:
            raise ValidationError({"detail": "50% advance payment must be verified first."})

        if order.payment_status == Order.PaymentStatus.PAID:
            return Response(
                {
                    "message": "Order is already fully paid.",
                    "order": OrderSerializer(order, context={"request": request}).data,
                },
                status=status.HTTP_200_OK,
            )

        serializer = FinalPaymentCompleteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        remaining = order.due_amount
        payment_method = serializer.validated_data.get("payment_method", Order.PaymentMethod.CASH_ON_DELIVERY)
        transaction_id = (serializer.validated_data.get("transaction_id") or "").strip()

        try:
            Payment.objects.create(
                order=order,
                payment_type=Payment.PaymentType.BALANCE,
                amount=remaining,
                payment_method=payment_method,
                gateway_name="store_pos",
                transaction_id=transaction_id,
                payment_status=Payment.Status.VERIFIED,
            )
        except (DjangoValidationError, IntegrityError) as exc:
            raise ValidationError({"detail": str(exc)})

        order.refresh_from_db()
        return Response(
            {
                "message": "Remaining 50% balance paid. Order is now Fully Paid.",
                "order": OrderSerializer(order, context={"request": request}).data,
            },
            status=status.HTTP_200_OK,
        )


class OrderTrackingView(APIView):
    """Customer & Store Owner Order Tracking API with items, quantities, payment breakdown & timestamps."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, pk):
        order = get_object_or_404(
            get_accessible_orders(request.user)
            .select_related("store", "customer")
            .prefetch_related("items__menu_item"),
            pk=pk,
        )

        final_step_key = (
            Order.Status.DELIVERED
            if order.order_type == Order.OrderType.DELIVERY
            else Order.Status.PICKED_UP
        )
        final_step_label = "Delivered" if final_step_key == Order.Status.DELIVERED else "Picked Up"

        steps = [
            {"key": Order.Status.PENDING, "label": "Pending"},
            {"key": Order.Status.CONFIRMED, "label": "Confirmed"},
            {"key": Order.Status.PREPARING, "label": "Preparing"},
            {"key": Order.Status.READY, "label": "Ready"},
            {"key": final_step_key, "label": final_step_label},
        ]

        step_keys = [s["key"] for s in steps]
        current_index = step_keys.index(order.status) if order.status in step_keys else -1

        timeline = [
            {
                "status": step["key"],
                "label": step["label"],
                "completed": current_index >= idx and order.status != Order.Status.CANCELLED,
                "current": step["key"] == order.status,
            }
            for idx, step in enumerate(steps)
        ]

        ordered_items = [
            {
                "menu_item_id": item.menu_item_id,
                "item_name": item.item_name,
                "quantity": item.quantity,
                "unit_price": item.unit_price,
                "subtotal": item.subtotal,
            }
            for item in order.items.all()
        ]
        total_item_quantity = sum(item.quantity for item in order.items.all())

        return Response(
            {
                "order_id": order.id,
                "store_name": order.store.name,
                "order_type": order.order_type,
                "ordered_items": ordered_items,
                "item_quantity": total_item_quantity,
                "total_amount": order.total_amount,
                "advance_payment": order.advance_amount,
                "remaining_balance": order.remaining_amount,
                "paid_amount": order.paid_amount,
                "payment_status": order.payment_status,
                "payment_status_display": order.get_payment_status_display(),
                "current_status": order.status,
                "current_status_display": order.get_status_display(),
                "payment_summary": {
                    "payment_status": order.payment_status,
                    "payment_status_display": order.get_payment_status_display(),
                    "total_amount": order.total_amount,
                    "advance_amount": order.advance_amount,
                    "remaining_amount": order.remaining_amount,
                    "paid_amount": order.paid_amount,
                    "due_amount": order.due_amount,
                },
                "current_order_status": order.status,
                "current_order_status_display": order.get_status_display(),
                "is_cancelled": order.status == Order.Status.CANCELLED,
                "has_unsettled_payment_on_cancel": order.has_unsettled_payment_on_cancel,
                "timeline": timeline,
                "created_at": order.created_at,
                "updated_at": order.updated_at,
            },
            status=status.HTTP_200_OK,
        )


class ShopOwnerOrderDashboardView(generics.ListAPIView):
    """
    Shop Owner Order Management API.
    Supports filtering by ?status=incoming|pending|confirmed|preparing|ready|completed|cancelled
    and optional ?store_id=<id>. Strictly scoped to stores owned by request.user.
    """

    permission_classes = [permissions.IsAuthenticated]
    serializer_class = OrderSerializer

    def get_base_queryset(self):
        user = self.request.user
        qs = Order.objects.select_related("customer", "store").prefetch_related(
            "items__menu_item", "payments", "feedback"
        )
        if not (user.is_staff or user.is_superuser):
            qs = qs.filter(store__owner=user)

        store_id = self.request.query_params.get("store_id")
        if store_id:
            qs = qs.filter(store_id=store_id)
        return qs.order_by("-created_at")

    def get_queryset(self):
        qs = self.get_base_queryset()
        status_filter = (self.request.query_params.get("status") or "").strip().lower()

        if status_filter == "incoming":
            return qs.filter(
                status__in=[
                    Order.Status.PENDING,
                    Order.Status.CONFIRMED,
                    Order.Status.PREPARING,
                    Order.Status.READY,
                ]
            )
        if status_filter == "completed":
            return qs.filter(status__in=[Order.Status.PICKED_UP, Order.Status.DELIVERED])
        if status_filter in [
            Order.Status.PENDING,
            Order.Status.CONFIRMED,
            Order.Status.PREPARING,
            Order.Status.READY,
            Order.Status.CANCELLED,
        ]:
            return qs.filter(status=status_filter)

        return qs

    def list(self, request, *args, **kwargs):
        base_qs = self.get_base_queryset()
        counts = {
            "all": base_qs.count(),
            "incoming": base_qs.filter(
                status__in=[
                    Order.Status.PENDING,
                    Order.Status.CONFIRMED,
                    Order.Status.PREPARING,
                    Order.Status.READY,
                ]
            ).count(),
            "pending": base_qs.filter(status=Order.Status.PENDING).count(),
            "confirmed": base_qs.filter(status=Order.Status.CONFIRMED).count(),
            "preparing": base_qs.filter(status=Order.Status.PREPARING).count(),
            "ready": base_qs.filter(status=Order.Status.READY).count(),
            "completed": base_qs.filter(
                status__in=[Order.Status.PICKED_UP, Order.Status.DELIVERED]
            ).count(),
            "cancelled": base_qs.filter(status=Order.Status.CANCELLED).count(),
        }
        queryset = self.get_queryset()
        serializer = self.get_serializer(queryset, many=True)
        return Response(
            {
                "counts": counts,
                "orders": serializer.data,
            },
            status=status.HTTP_200_OK,
        )


class CustomerFeedbackCreateView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        order = get_object_or_404(Order.objects.select_related("customer", "store"), pk=pk)

        if order.customer_id != request.user.id:
            raise PermissionDenied("Only the customer who placed this order can leave feedback.")

        if order.status not in [Order.Status.PICKED_UP, Order.Status.DELIVERED]:
            raise ValidationError(
                {"detail": "Feedback can only be submitted after the order is picked up or delivered."}
            )

        if hasattr(order, "feedback"):
            raise ValidationError({"detail": "Feedback has already been submitted for this order."})

        serializer = CustomerFeedbackSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        feedback = serializer.save(order=order, customer=request.user)

        return Response(
            {
                "message": "Thank you for your feedback!",
                "feedback": CustomerFeedbackSerializer(feedback).data,
            },
            status=status.HTTP_201_CREATED,
        )
