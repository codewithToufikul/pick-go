# Data migration: seed required roles and migrate existing User.role values

from django.db import migrations

REQUIRED_ROLES = [
    ("customer", "Customer"),
    ("shop_owner", "Shop Owner"),
    ("admin", "Admin"),
]


def seed_and_migrate_user_roles(apps, schema_editor):
    Role = apps.get_model("users", "Role")
    User = apps.get_model("users", "User")
    UserRole = apps.get_model("users", "UserRole")

    role_map = {}
    for code, name in REQUIRED_ROLES:
        role, _ = Role.objects.get_or_create(
            code=code,
            defaults={"name": name, "is_active": True},
        )
        role_map[code] = role

    for user in User.objects.all().iterator():
        role_code = getattr(user, "role", None) or "customer"
        if role_code not in role_map:
            role_obj, _ = Role.objects.get_or_create(
                code=role_code,
                defaults={"name": role_code.replace("_", " ").title(), "is_active": True},
            )
            role_map[role_code] = role_obj
        UserRole.objects.get_or_create(user=user, role=role_map[role_code])


def reverse_migrate_user_roles(apps, schema_editor):
    User = apps.get_model("users", "User")
    UserRole = apps.get_model("users", "UserRole")

    priority = {"admin": 3, "shop_owner": 2, "customer": 1}
    for user in User.objects.all().iterator():
        codes = list(
            UserRole.objects.filter(user=user).values_list("role__code", flat=True)
        )
        if codes:
            best_code = max(codes, key=lambda c: priority.get(c, 0))
            user.role = best_code
            user.save(update_fields=["role"])


class Migration(migrations.Migration):

    dependencies = [
        ("users", "0003_role_userrole_user_roles_shopownerapplication"),
    ]

    operations = [
        migrations.RunPython(seed_and_migrate_user_roles, reverse_migrate_user_roles),
    ]
