
from django.urls import path

from .views import (
    StoreMenuItemListCreateView,
    StoreMenuItemDetailView,
)


urlpatterns = [
    path(
        "<int:store_id>/menu-items/",
        StoreMenuItemListCreateView.as_view(),
        name="store-menu-items",
    ),

    path(
        "<int:store_id>/menu-items/<int:item_id>/",
        StoreMenuItemDetailView.as_view(),
        name="store-menu-item-detail",
    ),
]