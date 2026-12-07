from django.db import migrations
from django.utils import timezone


ROLE_DEFAULTS = {
    "superuser": "Legacy superuser role retained for historical rows.",
    "admin": "Can create Manager, Staff, and Delivery Staff users.",
    "manager": "Can create Staff and Delivery Staff users.",
    "staff": "Can operate assigned business workflows.",
    "delivery_staff": "Can operate delivery workflows.",
}

ROLE_MAP = {
    "superuser": "admin",
    "admin": "manager",
    "staff": "staff",
    "manager": "manager",
    "delivery_staff": "delivery_staff",
}


def copy_auth_users(apps, schema_editor):
    User = apps.get_model("accounts", "User")
    Role = apps.get_model("common", "Role")
    UserRole = apps.get_model("common", "UserRole")

    roles = {}
    for name, description in ROLE_DEFAULTS.items():
        role, _ = Role.objects.get_or_create(name=name, defaults={"description": description})
        roles[name] = role

    existing_ids = set(User.objects.values_list("id", flat=True))
    table_names = schema_editor.connection.introspection.table_names()
    auth_users = []
    if "auth_user" in table_names:
        with schema_editor.connection.cursor() as cursor:
            cursor.execute(
                """
                SELECT id, password, last_login, is_superuser, username,
                       first_name, last_name, email, is_staff, is_active, date_joined
                FROM auth_user
                ORDER BY id
                """
            )
            auth_users = cursor.fetchall()

    for (
        user_id,
        password,
        last_login,
        is_superuser,
        username,
        first_name,
        last_name,
        email,
        is_staff,
        is_active,
        date_joined,
    ) in auth_users:
        if user_id in existing_ids:
            continue
        historical = UserRole.objects.filter(user_id=user_id).select_related("role").first()
        if historical is not None:
            source_role = historical.role.name
        elif is_superuser:
            source_role = "superuser"
        elif is_staff:
            source_role = "staff"
        else:
            source_role = "staff"
        target_role = roles[ROLE_MAP.get(source_role, "staff")]
        if last_login is not None and timezone.is_naive(last_login):
            last_login = timezone.make_aware(last_login, timezone.utc)
        if date_joined is not None and timezone.is_naive(date_joined):
            date_joined = timezone.make_aware(date_joined, timezone.utc)
        User.objects.create(
            id=user_id,
            password=password,
            last_login=last_login,
            is_superuser=target_role.name == "admin",
            username=username,
            first_name=first_name,
            last_name=last_name,
            email=email,
            is_staff=True,
            is_active=is_active,
            date_joined=date_joined,
            role=target_role,
        )

    if schema_editor.connection.vendor == "mysql":
        with schema_editor.connection.cursor() as cursor:
            cursor.execute("SELECT COALESCE(MAX(id), 0) + 1 FROM users")
            next_id = cursor.fetchone()[0]
            cursor.execute(f"ALTER TABLE users AUTO_INCREMENT = {int(next_id)}")


def noop_reverse(apps, schema_editor):
    # Keep copied users. Do not delete auth_user or users rows.
    return


class Migration(migrations.Migration):
    dependencies = [
        ("accounts", "0001_initial"),
        ("common", "0003_extend_role_choices"),
    ]

    operations = [
        migrations.RunPython(copy_auth_users, noop_reverse),
    ]
