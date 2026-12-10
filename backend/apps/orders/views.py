from django.db.models import Q
from django.shortcuts import get_object_or_404
from rest_framework import generics, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from .models import CustomerFeedback, Order
from .serializers import (
    AdvancePaymentVerifySerializer,
    CustomerFeedbackSerializer,
    FinalPaymentSerializer,
    OrderCreateSerializer,
    OrderSerializer,
    OrderStatusUpdateSerializer,
)


def get_accessible_orders_queryset(user):
    """Returns orders where user is either the customer or the store owner (or staff)."""
    base_qs = Order.objects.select_related("customer", "store").prefetch_related(
        "items__menu_item", "feedback"
    )
    if user.is_staff or user.is_superuser:
        return base_qs.all()
    return base_qs.filter(Q(customer=user) | Q(store__owner=user)).distinct()


class OrderListCreateView(generics.ListCreateAPIView):
    """
    GET: List orders for the logged-in customer or store owner (supports ?status= & ?payment_status=).
    POST: Create a new order and auto-calculate total + 50% advance.
    """

    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        queryset = get_accessible_orders_queryset(self.request.user).order_by("-created_at")
        order_status = self.request.query_params.get("status")
        payment_status = self.request.query_params.get("payment_status")
        store_id = self.request.query_params.get("store")

        if order_status:
            queryset = queryset.filter(status=order_status)
        if payment_status:
            queryset = queryset.filter(payment_status=payment_status)
        if store_id:
            queryset = queryset.filter(store_id=store_id)
        return queryset

    def get_serializer_class(self):
        if self.request.method == "POST":
            return OrderCreateSerializer
        return OrderSerializer

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        order = serializer.save()
        output_serializer = OrderSerializer(order, context={"request": request})
        return Response(
            {
                "message": "Order placed successfully. Please complete 50% advance payment to confirm.",
                "order": output_serializer.data,
            },
            status=status.HTTP_201_CREATED,
        )


class OrderDetailView(generics.RetrieveAPIView):
    """GET: Retrieve full details of a specific order."""

    permission_classes = [IsAuthenticated]
    serializer_class = OrderSerializer

    def get_queryset(self):
        return get_accessible_orders_queryset(self.request.user)


class AdvancePaymentVerifyView(APIView):
    """POST: Verify 50% advance payment and move order status from Pending -> Confirmed."""

    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        order = get_object_or_404(get_accessible_orders_queryset(request.user), pk=pk)
        serializer = AdvancePaymentVerifySerializer(
            data=request.data, context={"order": order}
        )
        serializer.is_valid(raise_exception=True)

        paid_amount = serializer.validated_data["paid_amount"]
        order.paid_amount = paid_amount
        if "payment_method" in serializer.validated_data:
            order.payment_method = serializer.validated_data["payment_method"]
        if serializer.validated_data.get("transaction_id"):
            order.transaction_id = serializer.validated_data["transaction_id"]

        if order.paid_amount >= order.total_amount:
            order.payment_status = Order.PaymentStatus.PAID
        else:
            order.payment_status = Order.PaymentStatus.PARTIAL

        if order.status == Order.Status.PENDING:
            order.status = Order.Status.CONFIRMED

        order.save()
        return Response(
            {
                "message": "50% advance payment verified. Order is now Confirmed.",
                "order": OrderSerializer(order, context={"request": request}).data,
            },
            status=status.HTTP_200_OK,
        )


class FinalPaymentCompleteView(APIView):
    """POST: Collect remaining 50% due at Pickup or Delivery."""

    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        order = get_object_or_404(get_accessible_orders_queryset(request.user), pk=pk)
        serializer = FinalPaymentSerializer(data=request.data, context={"order": order})
        serializer.is_valid(raise_exception=True)

        order.paid_amount += serializer.validated_data["paid_amount"]
        if "payment_method" in serializer.validated_data:
            order.payment_method = serializer.validated_data["payment_method"]
        order.payment_status = Order.PaymentStatus.PAID
        order.save()

        return Response(
            {
                "message": "Remaining 50% payment completed. Order is now Fully Paid.",
                "order": OrderSerializer(order, context={"request": request}).data,
            },
            status=status.HTTP_200_OK,
        )


class OrderStatusUpdateView(APIView):
    """PATCH/POST: Update order workflow status (Pending -> Confirmed -> Preparing -> Ready -> Picked Up/Delivered)."""

    permission_classes = [IsAuthenticated]

    def patch(self, request, pk):
        order = get_object_or_404(get_accessible_orders_queryset(request.user), pk=pk)

        # Customers can only cancel their own pending/confirmed orders; store owners/staff update workflow stages
        requested_status = request.data.get("status")
        is_store_owner = getattr(order.store, "owner_id", None) == request.user.id
        if not (is_store_owner or request.user.is_staff or request.user.is_superuser):
            if not (order.customer_id == request.user.id and requested_status == Order.Status.CANCELLED):
                return Response(
                    {"detail": "Only the store owner can advance order preparation/delivery statuses."},
                    status=status.HTTP_403_FORBIDDEN,
                )

        serializer = OrderStatusUpdateSerializer(data=request.data, context={"order": order})
        serializer.is_valid(raise_exception=True)

        new_status = serializer.validated_data["status"]
        order.status = new_status
        if new_status == Order.Status.CANCELLED and order.paid_amount > 0:
            order.payment_status = Order.PaymentStatus.REFUNDED
        order.save()

        return Response(
            {
                "message": f"Order status updated to '{order.get_status_display()}'.",
                "order": OrderSerializer(order, context={"request": request}).data,
            },
            status=status.HTTP_200_OK,
        )

    def post(self, request, pk):
        return self.patch(request, pk)


class CustomerOrderTrackingView(APIView):
    """GET: Live customer order tracking timeline + payment breakdown."""

    permission_classes = [IsAuthenticated]

    def get(self, request, pk):
        order = get_object_or_404(get_accessible_orders_queryset(request.user), pk=pk)

        final_step_code = (
            Order.Status.DELIVERED
            if order.order_type == Order.OrderType.DELIVERY
            else Order.Status.PICKED_UP
        )
        final_step_label = (
            "Delivered" if order.order_type == Order.OrderType.DELIVERY else "Picked Up"
        )

        workflow_steps = [
            {"code": Order.Status.PENDING, "label": "Pending (Awaiting 50% Advance)"},
            {"code": Order.Status.CONFIRMED, "label": "Confirmed"},
            {"code": Order.Status.PREPARING, "label": "Preparing"},
            {"code": Order.Status.READY, "label": "Ready for Pickup / Dispatch"},
            {"code": final_step_code, "label": final_step_label},
        ]

        step_codes = [s["code"] for s in workflow_steps]
        is_cancelled = order.status == Order.Status.CANCELLED
        current_index = step_codes.index(order.status) if order.status in step_codes else -1

        timeline = []
        for idx, step in enumerate(workflow_steps):
            timeline.append(
                {
                    "step": idx + 1,
                    "code": step["code"],
                    "label": step["label"],
                    "completed": (not is_cancelled) and (idx <= current_index),
                    "is_current": (not is_cancelled) and (idx == current_index),
                }
            )

        return Response(
            {
                "order_id": order.id,
                "store_name": order.store.name,
                "order_type": order.order_type,
                "current_status": order.status,
                "current_status_display": order.get_status_display(),
                "is_cancelled": is_cancelled,
                "payment_summary": {
                    "payment_status": order.payment_status,
                    "payment_status_display": order.get_payment_status_display(),
                    "payment_method": order.payment_method,
                    "total_amount": order.total_amount,
                    "required_advance_50_percent": order.advance_amount,
                    "paid_amount": order.paid_amount,
                    "remaining_due_50_percent": order.due_amount,
                },
                "tracking_timeline": timeline,
                "last_updated": order.updated_at,
            },
            status=status.HTTP_200_OK,
        )


class OrderFeedbackCreateView(APIView):
    """POST: Allow customer to submit feedback once an order is Picked Up or Delivered."""

    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        order = get_object_or_404(Order, pk=pk, customer=request.user)

        if order.status not in [Order.Status.PICKED_UP, Order.Status.DELIVERED]:
            return Response(
                {"detail": "Feedback can only be submitted after the order is picked up or delivered."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if hasattr(order, "feedback"):
            return Response(
                {"detail": "Feedback has already been submitted for this order."},
                status=status.HTTP_400_BAD_REQUEST,
            )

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