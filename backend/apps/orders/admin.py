from django.contrib import admin
from .models import CustomerFeedback, Order, OrderItem, Payment


class OrderItemInline(admin.TabularInline):
    model = OrderItem
    extra = 0
    readonly_fields = ("item_name", "unit_price", "subtotal")


class PaymentInline(admin.TabularInline):
    model = Payment
    extra = 0


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "customer",
        "store",
        "order_type",
        "status",
        "payment_status",
        "total_amount",
        "advance_amount",
        "remaining_amount",
        "paid_amount",
        "created_at",
    )
    list_filter = ("status", "payment_status", "order_type", "payment_method", "store")
    search_fields = ("id", "customer__username", "store__name", "transaction_id")
    readonly_fields = ("total_amount", "advance_amount", "remaining_amount", "paid_amount")
    inlines = [OrderItemInline, PaymentInline]


@admin.register(Payment)
class PaymentAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "order",
        "payment_type",
        "amount",
        "payment_method",
        "transaction_id",
        "payment_status",
        "payment_date",
    )
    list_filter = ("payment_type", "payment_status", "payment_method")
    search_fields = ("order__id", "transaction_id")


@admin.register(CustomerFeedback)
class CustomerFeedbackAdmin(admin.ModelAdmin):
    list_display = ("id", "order", "customer", "rating", "store_status", "created_at")
    list_filter = ("rating",)