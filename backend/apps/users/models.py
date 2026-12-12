from django.conf import settings
from django.contrib.auth.models import AbstractUser, UserManager as DjangoUserManager
from django.db import models, transaction
from django.utils import timezone


class Role(models.Model):
    """Database-backed role definition (e.g., customer, shop_owner, admin)."""

    class Code(models.TextChoices):
        CUSTOMER = "customer", "Customer"
        SHOP_OWNER = "shop_owner", "Shop Owner"
        ADMIN = "admin", "Admin"

    name = models.CharField(max_length=50)
    code = models.CharField(max_length=30, unique=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["code"]

    def __str__(self):
        return f"{self.name} ({self.code})"


class UserManager(DjangoUserManager):
    """Custom manager that supports optional `role` / `roles` assignment on creation."""

    def _create_user(self, username, email, password, **extra_fields):
        role_code = extra_fields.pop("role", None)
        with transaction.atomic():
            user = super()._create_user(username, email, password, **extra_fields)
            if role_code:
                role, _ = Role.objects.get_or_create(
                    code=role_code,
                    defaults={"name": role_code.replace("_", " ").title()},
                )
                UserRole.objects.get_or_create(user=user, role=role)
        return user


class User(AbstractUser):
    """Custom user supporting multiple database-backed roles."""

    roles = models.ManyToManyField(
        Role,
        through="UserRole",
        through_fields=("user", "role"),
        related_name="users",
        blank=True,
    )
    phone = models.CharField(max_length=20, unique=True, null=True, blank=True)
    address = models.TextField(blank=True)
    photo = models.ImageField(upload_to="users/photos/", null=True, blank=True)
    photo_url = models.URLField(blank=True)

    objects = UserManager()

    def get_active_role_codes(self):
        """Return a list of active role codes assigned to this user."""
        return list(
            self.roles.filter(is_active=True).values_list("code", flat=True)
        )

    def has_role(self, role_code: str) -> bool:
        """Check whether the user is active and holds an active role with `role_code`."""
        if not self.is_active:
            return False
        return self.roles.filter(code=role_code, is_active=True).exists()

    def assign_role(self, role_code: str, assigned_by=None):
        """Idempotently assign an active role to this user."""
        role, _ = Role.objects.get_or_create(
            code=role_code,
            defaults={"name": role_code.replace("_", " ").title()},
        )
        user_role, _ = UserRole.objects.get_or_create(
            user=self,
            role=role,
            defaults={"assigned_by": assigned_by},
        )
        return user_role

    def __str__(self):
        codes = ", ".join(self.get_active_role_codes()) or "no roles"
        return f"{self.username} ({codes})"


class UserRole(models.Model):
    """Through model linking a User to a Role with assignment metadata."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="user_roles",
    )
    role = models.ForeignKey(
        Role,
        on_delete=models.CASCADE,
        related_name="user_roles",
    )
    assigned_at = models.DateTimeField(auto_now_add=True)
    assigned_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="assigned_roles",
    )

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["user", "role"],
                name="unique_user_role",
            )
        ]
        ordering = ["-assigned_at"]

    def __str__(self):
        return f"{self.user.username} -> {self.role.code}"


class ShopOwnerApplication(models.Model):
    """Application submitted by a Customer to become a Shop Owner."""

    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        APPROVED = "approved", "Approved"
        REJECTED = "rejected", "Rejected"

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="shop_owner_applications",
    )
    business_name = models.CharField(max_length=150)
    business_address = models.TextField(blank=True)
    business_phone = models.CharField(max_length=20, blank=True)
    notes = models.TextField(blank=True)
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.PENDING,
    )
    applied_at = models.DateTimeField(auto_now_add=True)
    reviewed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="reviewed_shop_owner_applications",
    )
    reviewed_at = models.DateTimeField(null=True, blank=True)
    rejection_reason = models.TextField(blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-applied_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["user"],
                condition=models.Q(status="pending"),
                name="unique_pending_shop_owner_application_per_user",
            )
        ]

    def approve(self, reviewer):
        """Atomically approve the application and grant the shop_owner role."""
        with transaction.atomic():
            self.status = self.Status.APPROVED
            self.reviewed_by = reviewer
            self.reviewed_at = timezone.now()
            self.rejection_reason = ""
            self.save(
                update_fields=[
                    "status",
                    "reviewed_by",
                    "reviewed_at",
                    "rejection_reason",
                    "updated_at",
                ]
            )
            self.user.assign_role(Role.Code.SHOP_OWNER, assigned_by=reviewer)

    def reject(self, reviewer, reason: str):
        """Atomically reject the application without granting the shop_owner role."""
        with transaction.atomic():
            self.status = self.Status.REJECTED
            self.reviewed_by = reviewer
            self.reviewed_at = timezone.now()
            self.rejection_reason = reason
            self.save(
                update_fields=[
                    "status",
                    "reviewed_by",
                    "reviewed_at",
                    "rejection_reason",
                    "updated_at",
                ]
            )

    def __str__(self):
        return f"{self.user.username} - {self.business_name} ({self.status})"
