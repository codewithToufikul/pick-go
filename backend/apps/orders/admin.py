from django.contrib import admin
from .models import CustomerFeedback, Order, OrderItem


class OrderItemInline(admin.TabularInline):
    model = OrderItem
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
        "payment_method",
        "advance_amount",
        "paid_amount",
        "total_amount",
        "created_at",
    )
    list_filter = ("status", "payment_status", "order_type", "payment_method", "store")
    search_fields = ("id", "customer__username", "store__name", "transaction_id")
    inlines = [OrderItemInline]


@admin.register(CustomerFeedback)
class CustomerFeedbackAdmin(admin.ModelAdmin):
    list_display = ("id", "order", "customer", "rating", "store_status", "created_at")
    list_filter = ("rating",)