# Final stage: remove legacy single-role column after data migration

from django.db import migrations


class Migration(migrations.Migration):

    dependencies = [
        ("users", "0004_migrate_user_roles"),
    ]

    operations = [
        migrations.RemoveField(
            model_name="user",
            name="role",
        ),
    ]
