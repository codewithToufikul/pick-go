from django.db.models import Q
from django.shortcuts import get_object_or_404
from rest_framework import generics, permissions, status
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import MenuItem, Store
from .serializers import MenuItemSerializer, StoreSerializer


class StoreListCreateView(generics.ListCreateAPIView):
    """List active stores or create a new store for the authenticated owner."""

    serializer_class = StoreSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]

    def get_queryset(self):
        queryset = (
            Store.objects.filter(is_active=True)
            .prefetch_related("menu_items")
            .order_by("-created_at")
        )
        search = self.request.query_params.get("search", "").strip()
        if search:
            queryset = queryset.filter(
                Q(name__icontains=search)
                | Q(address__icontains=search)
                | Q(menu_items__name__icontains=search)
            ).distinct()
        store_type = self.request.query_params.get("store_type", "").strip()
        if store_type:
            queryset = queryset.filter(store_type=store_type)
        return queryset

    def create(self, request, *args, **kwargs):
        if not (
            request.user
            and request.user.is_authenticated
            and (request.user.has_role("shop_owner") or request.user.is_staff)
        ):
            return Response(
                {"detail": "Only shop owners can create a store."},
                status=status.HTTP_403_FORBIDDEN,
            )
        return super().create(request, *args, **kwargs)

    def perform_create(self, serializer):
        serializer.save(owner=self.request.user)


class StoreDetailView(generics.RetrieveUpdateDestroyAPIView):
    """Retrieve, update, or delete a store."""

    serializer_class = StoreSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]

    def get_queryset(self):
        return Store.objects.prefetch_related("menu_items")

    def _has_store_permission(self, request, store):
        return bool(
            request.user
            and request.user.is_authenticated
            and (store.owner == request.user or request.user.is_staff)
        )

    def update(self, request, *args, **kwargs):
        store = self.get_object()
        if not self._has_store_permission(request, store):
            return Response(
                {"detail": "You do not have permission to modify this store."},
                status=status.HTTP_403_FORBIDDEN,
            )
        return super().update(request, *args, **kwargs)

    def destroy(self, request, *args, **kwargs):
        store = self.get_object()
        if not self._has_store_permission(request, store):
            return Response(
                {"detail": "You do not have permission to delete this store."},
                status=status.HTTP_403_FORBIDDEN,
            )
        return super().destroy(request, *args, **kwargs)


class StoreMenuListView(APIView):
    """List available menu items belonging to a specific store."""

    permission_classes = [permissions.IsAuthenticatedOrReadOnly]

    def get(self, request, pk):
        store = get_object_or_404(Store, pk=pk, is_active=True)
        items = MenuItem.objects.filter(store=store, is_available=True).order_by("id")
        serializer = MenuItemSerializer(items, many=True, context={"request": request})
        return Response(serializer.data, status=status.HTTP_200_OK)


class MenuItemListCreateView(generics.ListCreateAPIView):
    """List menu items or create a new menu item for an owned store."""

    serializer_class = MenuItemSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get_queryset(self):
        queryset = MenuItem.objects.select_related("store").filter(
            store__is_active=True,
            is_available=True,
        )
        store_id = self.request.query_params.get("store")
        if store_id:
            queryset = queryset.filter(store_id=store_id)
        return queryset.order_by("id")

    def create(self, request, *args, **kwargs):
        store_id = request.data.get("store")
        store = get_object_or_404(Store, pk=store_id)
        if not (
            request.user
            and request.user.is_authenticated
            and (store.owner == request.user or request.user.is_staff)
        ):
            return Response(
                {"detail": "You do not have permission to add menu items to this store."},
                status=status.HTTP_403_FORBIDDEN,
            )
        return super().create(request, *args, **kwargs)


class MenuItemDetailView(generics.RetrieveUpdateDestroyAPIView):
    """Retrieve, update, or delete a menu item for an owned store."""

    serializer_class = MenuItemSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get_queryset(self):
        return MenuItem.objects.select_related("store")

    def _has_item_permission(self, request, item):
        return bool(
            request.user
            and request.user.is_authenticated
            and (item.store.owner == request.user or request.user.is_staff)
        )

    def update(self, request, *args, **kwargs):
        item = self.get_object()
        if not self._has_item_permission(request, item):
            return Response(
                {"detail": "You do not have permission to modify this menu item."},
                status=status.HTTP_403_FORBIDDEN,
            )
        return super().update(request, *args, **kwargs)

    def destroy(self, request, *args, **kwargs):
        item = self.get_object()
        if not self._has_item_permission(request, item):
            return Response(
                {"detail": "You do not have permission to delete this menu item."},
                status=status.HTTP_403_FORBIDDEN,
            )
        return super().destroy(request, *args, **kwargs)