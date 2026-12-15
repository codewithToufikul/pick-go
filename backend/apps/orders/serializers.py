from decimal import Decimal
from django.db import transaction
from rest_framework import serializers
from apps.stores.models import MenuItem
from .models import CustomerFeedback, Order, OrderItem, Payment


class OrderItemCreateSerializer(serializers.Serializer):
    menu_item_id = serializers.PrimaryKeyRelatedField(
        queryset=MenuItem.objects.select_related("store").all(),
        source="menu_item",
    )
    quantity = serializers.IntegerField(min_value=1, default=1)


class OrderItemSerializer(serializers.ModelSerializer):
    menu_item_id = serializers.IntegerField(source="menu_item.id", read_only=True)
    menu_item_name = serializers.CharField(source="menu_item.name", read_only=True)

    class Meta:
        model = OrderItem
        fields = [
            "id",
            "menu_item_id",
            "menu_item_name",
            "item_name",
            "quantity",
            "unit_price",
            "subtotal",
        ]


class PaymentSerializer(serializers.ModelSerializer):
    payment_type_display = serializers.CharField(source="get_payment_type_display", read_only=True)
    payment_status_display = serializers.CharField(source="get_payment_status_display", read_only=True)

    class Meta:
        model = Payment
        fields = [
            "id",
            "payment_type",
            "payment_type_display",
            "amount",
            "payment_method",
            "gateway_name",
            "transaction_id",
            "payment_status",
            "payment_status_display",
            "payment_date",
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
    customer_name = serializers.CharField(source="customer.username", read_only=True)
    store_name = serializers.CharField(source="store.name", read_only=True)
    order_type_display = serializers.CharField(source="get_order_type_display", read_only=True)
    status_display = serializers.CharField(source="get_status_display", read_only=True)
    payment_status_display = serializers.CharField(source="get_payment_status_display", read_only=True)
    due_amount = serializers.DecimalField(max_digits=10, decimal_places=2, read_only=True)
    has_unsettled_payment_on_cancel = serializers.BooleanField(read_only=True)
    items = OrderItemSerializer(many=True, read_only=True)
    payments = PaymentSerializer(many=True, read_only=True)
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
            "remaining_amount",
            "paid_amount",
            "due_amount",
            "has_unsettled_payment_on_cancel",
            "transaction_id",
            "delivery_address",
            "items",
            "payments",
            "feedback",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "customer",
            "status",
            "payment_status",
            "total_amount",
            "advance_amount",
            "remaining_amount",
            "paid_amount",
            "transaction_id",
            "created_at",
            "updated_at",
        ]


class OrderCreateSerializer(serializers.ModelSerializer):
    items = OrderItemCreateSerializer(many=True, write_only=True)

    class Meta:
        model = Order
        fields = [
            "store",
            "order_type",
            "payment_method",
            "delivery_address",
            "items",
        ]

    def validate(self, attrs):
        store = attrs["store"]
        items_data = attrs.get("items", [])
        order_type = attrs.get("order_type", Order.OrderType.PICKUP)
        delivery_address = (attrs.get("delivery_address") or "").strip()

        if not store.is_active:
            raise serializers.ValidationError({"store": f"Store '{store.name}' is currently inactive."})

        if not items_data:
            raise serializers.ValidationError({"items": "At least one menu item is required."})

        if order_type == Order.OrderType.DELIVERY and not delivery_address:
            raise serializers.ValidationError(
                {"delivery_address": "Delivery address is required for delivery orders."}
            )

        for entry in items_data:
            menu_item = entry["menu_item"]
            if menu_item.store_id != store.id:
                raise serializers.ValidationError(
                    {"items": f"'{menu_item.name}' does not belong to store '{store.name}'."}
                )
            if not menu_item.is_available:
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
            **validated_data,
        )

        for entry in items_data:
            menu_item = entry["menu_item"]
            OrderItem.objects.create(
                order=order,
                menu_item=menu_item,
                item_name=menu_item.name,
                quantity=entry["quantity"],
                unit_price=menu_item.price,
            )

        order.refresh_from_db()
        return order


class OrderStatusUpdateSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=Order.Status.choices)


class PaymentInitiateSerializer(serializers.Serializer):
    payment_type = serializers.ChoiceField(
        choices=Payment.PaymentType.choices,
        default=Payment.PaymentType.ADVANCE,
    )
    payment_method = serializers.ChoiceField(
        choices=Order.PaymentMethod.choices,
        required=False,
    )
    gateway_name = serializers.CharField(max_length=50, required=False, default="generic_gateway")


class PaymentWebhookSerializer(serializers.Serializer):
    transaction_id = serializers.CharField(max_length=100)
    order_id = serializers.IntegerField()
    amount = serializers.DecimalField(max_digits=10, decimal_places=2)
    status = serializers.ChoiceField(choices=["SUCCESS", "FAILED"])
    gateway_name = serializers.CharField(max_length=50, required=False, default="generic_gateway")


class FinalPaymentCompleteSerializer(serializers.Serializer):
    payment_method = serializers.ChoiceField(choices=Order.PaymentMethod.choices, required=False)
    transaction_id = serializers.CharField(max_length=100, required=False, allow_blank=True)