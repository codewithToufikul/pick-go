from django.contrib.auth.models import AbstractUser
from django.db import models


class User(AbstractUser):
    """Custom user supporting admin, shop owners and customers."""

    class Role(models.TextChoices):
        ADMIN = "admin", "Admin"
        SHOP_OWNER = "shop_owner", "Shop Owner"
        CUSTOMER = "customer", "Customer"

    role = models.CharField(
        max_length=20,
        choices=Role.choices,
        default=Role.CUSTOMER,
    )

    phone = models.CharField(max_length=20, unique=True, null=True, blank=True)
    address = models.TextField(blank=True)
    photo = models.ImageField(upload_to="users/photos/", null=True, blank=True)
    photo_url = models.URLField(blank=True)

    def __str__(self):
        return f"{self.username} ({self.get_role_display()})"