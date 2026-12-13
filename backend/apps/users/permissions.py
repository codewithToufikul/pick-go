from rest_framework.permissions import BasePermission

from .models import Role


class HasRolePermission(BasePermission):
    """Base permission checking active user + active DB-backed role assignment."""

    required_role: str = ""

    def has_permission(self, request, view):
        user = getattr(request, "user", None)
        if not user or not user.is_authenticated or not user.is_active:
            return False
        if not self.required_role:
            return False
        return user.has_role(self.required_role)


class IsCustomer(HasRolePermission):
    """Allow access only to active users with an active `customer` role."""

    required_role = Role.Code.CUSTOMER


class IsShopOwner(HasRolePermission):
    """Allow access only to active users with an active `shop_owner` role."""

    required_role = Role.Code.SHOP_OWNER


class IsAdmin(HasRolePermission):
    """Allow access only to active users with an active business `admin` role.

    Note: This checks the database-backed `admin` Role, separate from Django's
    `is_staff` / `is_superuser` flags.
    """

    required_role = Role.Code.ADMIN
