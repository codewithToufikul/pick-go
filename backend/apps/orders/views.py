from decimal import Decimal
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db.models import Q
from django.shortcuts import get_object_or_404
from rest_framework import generics, permissions, status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import CustomerFeedback, Order, Payment
from .serializers import (
    AdvancePaymentVerifySerializer,
    CustomerFeedbackSerializer,
    FinalPaymentCompleteSerializer,
    OrderCreateSerializer,
    OrderSerializer,
    OrderStatusUpdateSerializer,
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

        return Response(
            {
                "message": f"Order status updated to '{order.get_status_display()}'.",
                "order": OrderSerializer(order, context={"request": request}).data,
            },
            status=status.HTTP_200_OK,
        )


class AdvancePaymentVerifyView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        order = get_object_or_404(
            get_accessible_orders(request.user).select_related("store", "customer"),
            pk=pk,
        )

        if order.status == Order.Status.CANCELLED:
            raise ValidationError({"detail": "Cannot verify payment for a cancelled order."})

        if order.payment_status in [Order.PaymentStatus.PARTIAL, Order.PaymentStatus.PAID]:
            return Response(
                {
                    "message": "50% advance payment is already verified.",
                    "order": OrderSerializer(order, context={"request": request}).data,
                },
                status=status.HTTP_200_OK,
            )

        serializer = AdvancePaymentVerifySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        paid_amount = serializer.validated_data.get("paid_amount", order.advance_amount)
        if paid_amount < order.advance_amount:
            raise ValidationError(
                {"paid_amount": f"Minimum 50% advance required is {order.advance_amount} BDT."}
            )

        payment_method = serializer.validated_data.get("payment_method", order.payment_method)
        transaction_id = (serializer.validated_data.get("transaction_id") or "").strip()

        try:
            Payment.objects.create(
                order=order,
                payment_type=Payment.PaymentType.ADVANCE,
                amount=paid_amount,
                payment_method=payment_method,
                transaction_id=transaction_id,
                payment_status=Payment.Status.VERIFIED,
            )
        except DjangoValidationError as exc:
            raise ValidationError({"detail": exc.messages})

        order.refresh_from_db()
        return Response(
            {
                "message": "50% advance payment verified. Order is now Confirmed.",
                "order": OrderSerializer(order, context={"request": request}).data,
            },
            status=status.HTTP_200_OK,
        )


class FinalPaymentCompleteView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        order = get_object_or_404(
            get_accessible_orders(request.user).select_related("store", "customer"),
            pk=pk,
        )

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
        payment_method = serializer.validated_data.get("payment_method", order.payment_method)
        transaction_id = (serializer.validated_data.get("transaction_id") or "").strip()

        try:
            Payment.objects.create(
                order=order,
                payment_type=Payment.PaymentType.BALANCE,
                amount=remaining,
                payment_method=payment_method,
                transaction_id=transaction_id,
                payment_status=Payment.Status.VERIFIED,
            )
        except DjangoValidationError as exc:
            raise ValidationError({"detail": exc.messages})

        order.refresh_from_db()
        return Response(
            {
                "message": "Remaining 50% balance paid. Order is now Fully Paid.",
                "order": OrderSerializer(order, context={"request": request}).data,
            },
            status=status.HTTP_200_OK,
        )


class OrderTrackingView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, pk):
        order = get_object_or_404(
            get_accessible_orders(request.user).select_related("store", "customer"),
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

        timeline = []
        for idx, step in enumerate(steps):
            timeline.append(
                {
                    "status": step["key"],
                    "label": step["label"],
                    "completed": current_index >= idx and order.status != Order.Status.CANCELLED,
                    "current": step["key"] == order.status,
                }
            )

        return Response(
            {
                "order_id": order.id,
                "store_name": order.store.name,
                "order_type": order.order_type,
                "current_status": order.status,
                "current_status_display": order.get_status_display(),
                "is_cancelled": order.status == Order.Status.CANCELLED,
                "payment_summary": {
                    "payment_status": order.payment_status,
                    "payment_status_display": order.get_payment_status_display(),
                    "total_amount": order.total_amount,
                    "advance_amount": order.advance_amount,
                    "remaining_amount": order.remaining_amount,
                    "paid_amount": order.paid_amount,
                    "due_amount": order.due_amount,
                },
                "timeline": timeline,
                "updated_at": order.updated_at,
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