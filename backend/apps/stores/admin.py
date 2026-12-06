from django.contrib import admin
from .models import MenuItem, Store


@admin.register(Store)
class StoreAdmin(admin.ModelAdmin):
    list_display = ("id", "name", "store_type", "owner", "is_active", "created_at")
    list_filter = ("store_type", "is_active")
    search_fields = ("name", "address", "owner__username")


@admin.register(MenuItem)
class MenuItemAdmin(admin.ModelAdmin):
    list_display = ("id", "name", "store", "price", "is_available")
    list_filter = ("is_available", "store")
    search_fields = ("name", "store__name")
