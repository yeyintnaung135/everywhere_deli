from django.db import migrations


ROLE_DEFAULTS = {
    "superuser": "Can create admin users and manage the system.",
    "admin": "Can create staff users and operate the business.",
    "staff": "Can operate assigned business workflows.",
}


def seed_roles_and_assign_existing_users(apps, schema_editor):
    Role = apps.get_model("common", "Role")
    UserRole = apps.get_model("common", "UserRole")

    roles = {}
    for name, description in ROLE_DEFAULTS.items():
        role, _ = Role.objects.get_or_create(
            name=name,
            defaults={"description": description},
        )
        roles[name] = role

    table_names = schema_editor.connection.introspection.table_names()
    if "auth_user" not in table_names:
        return

    with schema_editor.connection.cursor() as cursor:
        cursor.execute("SELECT id, is_superuser, is_staff FROM auth_user")
        auth_users = cursor.fetchall()

    for user_id, is_superuser, is_staff in auth_users:
        if UserRole.objects.filter(user_id=user_id).exists():
            continue
        if is_superuser:
            role_name = "superuser"
        elif is_staff:
            role_name = "staff"
        else:
            continue
        UserRole.objects.create(user_id=user_id, role=roles[role_name])


def unseed_roles(apps, schema_editor):
    Role = apps.get_model("common", "Role")
    UserRole = apps.get_model("common", "UserRole")
    UserRole.objects.all().delete()
    Role.objects.filter(name__in=ROLE_DEFAULTS).delete()


class Migration(migrations.Migration):
    dependencies = [
        ("common", "0001_initial"),
    ]

    operations = [
        migrations.RunPython(seed_roles_and_assign_existing_users, unseed_roles),
    ]
