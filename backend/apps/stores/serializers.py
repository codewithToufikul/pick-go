
from rest_framework import serializers

from .models import MenuItem


class MenuItemSerializer(serializers.ModelSerializer):
    """Serializer for creating, viewing and updating menu items."""

    store = serializers.PrimaryKeyRelatedField(
        read_only=True
    )

    image = serializers.ImageField(
        required=False,
        allow_null=True
    )

    class Meta:
        model = MenuItem

        fields = [
            "id",
            "store",
            "name",
            "category",
            "description",
            "price",
            "image",
            "is_available",
            "created_at",
            "updated_at",
        ]

        read_only_fields = [
            "id",
            "store",
            "created_at",
            "updated_at",
        ]

    def validate_name(self, value):
        value = value.strip()

        if not value:
            raise serializers.ValidationError(
                "Food item name cannot be empty."
            )

        return value

    def validate_category(self, value):
        value = value.strip()

        if not value:
            raise serializers.ValidationError(
                "Category cannot be empty."
            )

        return value

    def validate_price(self, value):
        if value <= 0:
            raise serializers.ValidationError(
                "Price must be greater than zero."
            )

        return value