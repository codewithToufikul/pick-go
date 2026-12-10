from decimal import Decimal
from django.db import transaction
from rest_framework import serializers
from apps.stores.models import MenuItem
from .models import CustomerFeedback, Order, OrderItem


class OrderItemInputSerializer(serializers.Serializer):
    """Input structure for creating order items."""

    menu_item_id = serializers.PrimaryKeyRelatedField(
        queryset=MenuItem.objects.all(),
        source="menu_item",
    )
    quantity = serializers.IntegerField(min_value=1, default=1)


class OrderItemSerializer(serializers.ModelSerializer):
    """Detailed read serializer for each item inside an order."""

    menu_item_id = serializers.IntegerField(source="menu_item.id", read_only=True)
    menu_item_name = serializers.CharField(source="menu_item.name", read_only=True)
    subtotal = serializers.DecimalField(max_digits=10, decimal_places=2, read_only=True)

    class Meta:
        model = OrderItem
        fields = [
            "id",
            "menu_item_id",
            "menu_item_name",
            "quantity",
            "unit_price",
            "subtotal",
        ]


class CustomerFeedbackSerializer(serializers.ModelSerializer):
    customer_name = serializers.CharField(source="customer.username", read_only=True)

    class Meta:
        model = CustomerFeedback
        fields = [
            "id",
            "order",
            "customer",
            "customer_name",
            "rating",
            "review",
            "store_status",
            "created_at",
        ]
        read_only_fields = ["id", "order", "customer", "customer_name", "created_at"]


class OrderSerializer(serializers.ModelSerializer):
    """Full order representation with payment breakdown and line items."""

    customer_name = serializers.CharField(source="customer.username", read_only=True)
    store_name = serializers.CharField(source="store.name", read_only=True)
    status_display = serializers.CharField(source="get_status_display", read_only=True)
    payment_status_display = serializers.CharField(
        source="get_payment_status_display", read_only=True
    )
    order_type_display = serializers.CharField(source="get_order_type_display", read_only=True)
    due_amount = serializers.DecimalField(max_digits=10, decimal_places=2, read_only=True)
    items = OrderItemSerializer(many=True, read_only=True)
    feedback = CustomerFeedbackSerializer(read_only=True)

    class Meta:
        model = Order
        fields = [
            "id",
            "customer",
            "customer_name",
            "store",
            "store_name",
            "order_type",
            "order_type_display",
            "status",
            "status_display",
            "payment_status",
            "payment_status_display",
            "payment_method",
            "total_amount",
            "advance_amount",
            "paid_amount",
            "due_amount",
            "transaction_id",
            "delivery_address",
            "items",
            "feedback",
            "created_at",
            "updated_at",
        ]


class OrderCreateSerializer(serializers.ModelSerializer):
    """Creates an order and calculates backend totals + 50% advance."""

    items = OrderItemInputSerializer(many=True, write_only=True)

    class Meta:
        model = Order
        fields = [
            "id",
            "store",
            "order_type",
            "payment_method",
            "delivery_address",
            "items",
        ]

    def validate(self, attrs):
        store = attrs.get("store")
        order_type = attrs.get("order_type", Order.OrderType.PICKUP)
        delivery_address = attrs.get("delivery_address", "").strip()
        items = attrs.get("items", [])

        if not items:
            raise serializers.ValidationError({"items": "Order must contain at least one item."})

        if order_type == Order.OrderType.DELIVERY and not delivery_address:
            raise serializers.ValidationError(
                {"delivery_address": "Delivery address is required for delivery orders."}
            )

        for entry in items:
            menu_item = entry["menu_item"]
            if menu_item.store_id != store.id:
                raise serializers.ValidationError(
                    {
                        "items": f"'{menu_item.name}' does not belong to store '{store.name}'."
                    }
                )
            if hasattr(menu_item, "is_available") and not menu_item.is_available:
                raise serializers.ValidationError(
                    {"items": f"'{menu_item.name}' is currently unavailable."}
                )

        return attrs

    @transaction.atomic
    def create(self, validated_data):
        items_data = validated_data.pop("items")
        customer = self.context["request"].user

        order = Order.objects.create(
            customer=customer,
            status=Order.Status.PENDING,
            payment_status=Order.PaymentStatus.UNPAID,
            **validated_data,
        )

        order_items = [
            OrderItem(
                order=order,
                menu_item=entry["menu_item"],
                quantity=entry["quantity"],
                unit_price=entry["menu_item"].price,
            )
            for entry in items_data
        ]
        OrderItem.objects.bulk_create(order_items)
        order.calculate_totals()
        return order


class AdvancePaymentVerifySerializer(serializers.Serializer):
    """Verifies the required 50% advance payment and confirms the order."""

    payment_method = serializers.ChoiceField(choices=Order.PaymentMethod.choices, required=False)
    paid_amount = serializers.DecimalField(max_digits=10, decimal_places=2)
    transaction_id = serializers.CharField(max_length=100, required=False, allow_blank=True)

    def validate(self, attrs):
        order = self.context["order"]

        if order.status == Order.Status.CANCELLED:
            raise serializers.ValidationError("Cannot verify payment for a cancelled order.")

        if order.payment_status in [Order.PaymentStatus.PARTIAL, Order.PaymentStatus.PAID]:
            raise serializers.ValidationError("Advance payment has already been verified.")

        paid_amount = attrs["paid_amount"]
        if paid_amount < order.advance_amount:
            raise serializers.ValidationError(
                {
                    "paid_amount": (
                        f"Minimum 50% advance required is {order.advance_amount} BDT."
                    )
                }
            )

        if paid_amount > order.total_amount:
            raise serializers.ValidationError(
                {"paid_amount": f"Paid amount cannot exceed total ({order.total_amount} BDT)."}
            )

        return attrs


class FinalPaymentSerializer(serializers.Serializer):
    """Collects remaining 50% balance at Pickup or Delivery."""

    payment_method = serializers.ChoiceField(choices=Order.PaymentMethod.choices, required=False)
    paid_amount = serializers.DecimalField(max_digits=10, decimal_places=2, required=False)

    def validate(self, attrs):
        order = self.context["order"]

        if order.status == Order.Status.CANCELLED:
            raise serializers.ValidationError("Cannot complete payment for a cancelled order.")

        if order.payment_status == Order.PaymentStatus.UNPAID:
            raise serializers.ValidationError(
                "50% advance payment must be verified before final payment."
            )

        if order.payment_status == Order.PaymentStatus.PAID:
            raise serializers.ValidationError("Order is already fully paid.")

        expected_due = order.due_amount
        paid_amount = attrs.get("paid_amount", expected_due)
        if paid_amount != expected_due:
            raise serializers.ValidationError(
                {"paid_amount": f"Exact due amount required is {expected_due} BDT."}
            )
        attrs["paid_amount"] = paid_amount
        return attrs


class OrderStatusUpdateSerializer(serializers.Serializer):
    """Validates sequential order status updates."""

    status = serializers.ChoiceField(choices=Order.Status.choices)

    VALID_TRANSITIONS = {
        Order.Status.PENDING: [Order.Status.CONFIRMED, Order.Status.CANCELLED],
        Order.Status.CONFIRMED: [Order.Status.PREPARING, Order.Status.CANCELLED],
        Order.Status.PREPARING: [Order.Status.READY, Order.Status.CANCELLED],
        Order.Status.READY: [Order.Status.PICKED_UP, Order.Status.DELIVERED, Order.Status.CANCELLED],
        Order.Status.PICKED_UP: [],
        Order.Status.DELIVERED: [],
        Order.Status.CANCELLED: [],
    }

    def validate_status(self, new_status):
        order = self.context["order"]
        current_status = order.status

        if new_status == current_status:
            return new_status

        allowed = self.VALID_TRANSITIONS.get(current_status, [])
        if new_status not in allowed:
            raise serializers.ValidationError(
                f"Cannot transition order from '{current_status}' to '{new_status}'."
            )

        if new_status == Order.Status.CONFIRMED and order.payment_status == Order.PaymentStatus.UNPAID:
            raise serializers.ValidationError(
                "Order cannot be confirmed until 50% advance payment is verified."
            )

        if new_status == Order.Status.PICKED_UP and order.order_type != Order.OrderType.PICKUP:
            raise serializers.ValidationError(
                "Delivery orders must be marked as 'delivered', not 'picked_up'."
            )

        if new_status == Order.Status.DELIVERED and order.order_type != Order.OrderType.DELIVERY:
            raise serializers.ValidationError(
                "Pickup orders must be marked as 'picked_up', not 'delivered'."
            )

        return new_status