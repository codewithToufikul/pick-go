from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin

from .models import Role, ShopOwnerApplication, User, UserRole


class UserRoleInline(admin.TabularInline):
    model = UserRole
    fk_name = "user"
    extra = 1
    autocomplete_fields = ("role", "assigned_by")
    readonly_fields = ("assigned_at",)


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    list_display = ("username", "email", "phone", "display_roles", "is_active", "is_staff")
    list_filter = ("roles", "is_staff", "is_active")
    search_fields = ("username", "email", "phone")
    inlines = (UserRoleInline,)
    fieldsets = BaseUserAdmin.fieldsets + (
        ("Pick&Go Profile", {"fields": ("phone", "address", "photo", "photo_url")}),
    )

    @admin.display(description="Roles")
    def display_roles(self, obj):
        return ", ".join(obj.get_active_role_codes()) or "-"


@admin.register(Role)
class RoleAdmin(admin.ModelAdmin):
    list_display = ("id", "code", "name", "is_active", "created_at")
    list_filter = ("is_active",)
    search_fields = ("code", "name")
    readonly_fields = ("created_at",)


@admin.register(UserRole)
class UserRoleAdmin(admin.ModelAdmin):
    list_display = ("id", "user", "role", "assigned_by", "assigned_at")
    list_filter = ("role",)
    search_fields = ("user__username", "user__email", "role__code")
    autocomplete_fields = ("user", "role", "assigned_by")
    readonly_fields = ("assigned_at",)


@admin.register(ShopOwnerApplication)
class ShopOwnerApplicationAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "user",
        "business_name",
        "status",
        "applied_at",
        "reviewed_by",
        "reviewed_at",
    )
    list_filter = ("status", "applied_at", "reviewed_at")
    search_fields = ("user__username", "user__email", "business_name")
    autocomplete_fields = ("user", "reviewed_by")
    readonly_fields = ("applied_at", "reviewed_at", "updated_at")
