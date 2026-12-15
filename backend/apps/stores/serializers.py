from django.db.models import Avg
from rest_framework import serializers

from apps.orders.models import CustomerFeedback
from .models import MenuItem, Store


class MenuItemSerializer(serializers.ModelSerializer):
    store_name = serializers.CharField(source="store.name", read_only=True)

    class Meta:
        model = MenuItem
        fields = [
            "id",
            "store",
            "store_name",
            "name",
            "description",
            "price",
            "image",
            "is_available",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]


class StoreReviewSerializer(serializers.ModelSerializer):
    customer_name = serializers.CharField(source="customer.username", read_only=True)

    class Meta:
        model = CustomerFeedback
        fields = ["id", "customer_name", "rating", "review", "store_status", "created_at"]


class StoreSerializer(serializers.ModelSerializer):
    owner_username = serializers.CharField(source="owner.username", read_only=True)
    menu_items = MenuItemSerializer(many=True, read_only=True)
    average_rating = serializers.SerializerMethodField()
    review_count = serializers.SerializerMethodField()
    reviews = serializers.SerializerMethodField()

    class Meta:
        model = Store
        fields = [
            "id",
            "owner",
            "owner_username",
            "name",
            "store_type",
            "address",
            "is_active",
            "average_rating",
            "review_count",
            "reviews",
            "menu_items",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "owner", "created_at", "updated_at"]

    def get_average_rating(self, obj):
        avg = CustomerFeedback.objects.filter(order__store=obj).aggregate(
            avg=Avg("rating")
        )["avg"]
        return round(float(avg), 1) if avg is not None else 4.8

    def get_review_count(self, obj):
        return CustomerFeedback.objects.filter(order__store=obj).count()

    def get_reviews(self, obj):
        qs = (
            CustomerFeedback.objects.filter(order__store=obj)
            .select_related("customer")
            .order_by("-created_at")[:10]
        )
        return StoreReviewSerializer(qs, many=True).data
