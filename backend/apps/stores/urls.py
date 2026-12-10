from django.urls import path

from .views import (
    MenuItemListCreateView,
    StoreDetailView,
    StoreListCreateView,
    StoreMenuListView,
)

urlpatterns = [
    path("", StoreListCreateView.as_view(), name="store-list-create"),
    path("<int:pk>/", StoreDetailView.as_view(), name="store-detail"),
    path("<int:pk>/menu/", StoreMenuListView.as_view(), name="store-menu-list"),
    path("menu-items/", MenuItemListCreateView.as_view(), name="menu-item-list-create"),
]