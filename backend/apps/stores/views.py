
from django.shortcuts import get_object_or_404

from rest_framework import generics
from rest_framework.permissions import AllowAny, SAFE_METHODS

from apps.users.permissions import IsShopOwner

from .models import Store, MenuItem
from .serializers import MenuItemSerializer


class StoreMenuItemListCreateView(generics.ListCreateAPIView):
    """
    GET: List available menu items of a store.
    POST: Create a menu item for the owner's store.
    """

    serializer_class = MenuItemSerializer
    http_method_names = ["get", "post", "head", "options"]

    def get_permissions(self):
        if self.request.method in SAFE_METHODS:
            return [AllowAny()]

        return [IsShopOwner()]

    def get_store(self):
        return get_object_or_404(
            Store,
            pk=self.kwargs["store_id"]
        )

    def get_queryset(self):
        store = self.get_store()
        user = self.request.user

        if (
            user.is_authenticated
            and user.role == "shop_owner"
            and store.owner_id == user.id
        ):
            return store.menu_items.all().order_by("-created_at")

        if not store.is_active:
            return MenuItem.objects.none()

        return store.menu_items.filter(
            is_available=True
        ).order_by("-created_at")

    def perform_create(self, serializer):
        store = get_object_or_404(
            Store,
            pk=self.kwargs["store_id"],
            owner=self.request.user
        )

        serializer.save(store=store)


class StoreMenuItemDetailView(generics.RetrieveUpdateDestroyAPIView):
    """
    GET: View a menu item.
    PATCH: Update a menu item.
    DELETE: Delete a menu item.
    """

    serializer_class = MenuItemSerializer
    lookup_url_kwarg = "item_id"

    http_method_names = [
        "get",
        "patch",
        "delete",
        "head",
        "options"
    ]

    def get_permissions(self):
        if self.request.method in SAFE_METHODS:
            return [AllowAny()]

        return [IsShopOwner()]

    def get_queryset(self):
        store = get_object_or_404(
            Store,
            pk=self.kwargs["store_id"]
        )

        user = self.request.user

        if self.request.method not in SAFE_METHODS:
            if (
                not user.is_authenticated
                or user.role != "shop_owner"
                or store.owner_id != user.id
            ):
                return MenuItem.objects.none()

            return store.menu_items.all()

        if (
            user.is_authenticated
            and user.role == "shop_owner"
            and store.owner_id == user.id
        ):
            return store.menu_items.all()

        if not store.is_active:
            return MenuItem.objects.none()

        return store.menu_items.filter(is_available=True)