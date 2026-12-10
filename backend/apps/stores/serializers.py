from rest_framework import serializers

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


class StoreSerializer(serializers.ModelSerializer):
    owner_username = serializers.CharField(source="owner.username", read_only=True)
    menu_items = MenuItemSerializer(many=True, read_only=True)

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
            "menu_items",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "owner", "created_at", "updated_at"]