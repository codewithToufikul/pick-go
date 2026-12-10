
from decimal import Decimal

from django.conf import settings
from django.core.validators import MinValueValidator
from django.db import models


class Store(models.Model):
    """Shop / store owned by a shop_owner user."""

    class StoreType(models.TextChoices):
        RESTAURANT = "restaurant", "Restaurant"
        LIVE_BAKERY = "live_bakery", "Live Bakery"
        CAFE = "cafe", "Cafe"
        GROCERY = "grocery", "Grocery"
        OTHER = "other", "Other"

    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="stores",
    )

    name = models.CharField(max_length=150)

    store_type = models.CharField(
        max_length=30,
        choices=StoreType.choices,
        default=StoreType.RESTAURANT,
    )

    address = models.TextField()

    is_active = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)

    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.name} ({self.get_store_type_display()})"


class MenuItem(models.Model):
    """Item / menu entry belonging to a store."""

    store = models.ForeignKey(
        Store,
        on_delete=models.CASCADE,
        related_name="menu_items",
    )

    name = models.CharField(max_length=150)

    category = models.CharField(
        max_length=100,
        default="General",
    )

    description = models.TextField(blank=True)

    price = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        validators=[
            MinValueValidator(Decimal("0.01"))
        ],
    )

    image = models.ImageField(
        upload_to="stores/menu/",
        null=True,
        blank=True,
    )

    is_available = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)

    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.name} - {self.store.name}"