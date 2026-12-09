from django.db import migrations


def convert_to_utf8mb4(apps, schema_editor):
    """Ensure Myanmar / Unicode text can be stored (fixes Incorrect string value 500s)."""
    connection = schema_editor.connection
    if connection.vendor != "mysql":
        return

    with connection.cursor() as cursor:
        cursor.execute("SELECT DATABASE()")
        database = cursor.fetchone()[0]
        if not database:
            return

        cursor.execute(
            f"ALTER DATABASE `{database}` "
            "CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
        )
        cursor.execute(
            """
            SELECT TABLE_NAME
            FROM information_schema.TABLES
            WHERE TABLE_SCHEMA = %s AND TABLE_TYPE = 'BASE TABLE'
            """,
            [database],
        )
        tables = [row[0] for row in cursor.fetchall()]

        for table in tables:
            cursor.execute(
                f"ALTER TABLE `{table}` "
                "CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
            )


def noop_reverse(apps, schema_editor):
    return


class Migration(migrations.Migration):
    atomic = False

    dependencies = [
        ("common", "0006_drop_user_roles_table"),
    ]

    operations = [
        migrations.RunPython(convert_to_utf8mb4, noop_reverse),
    ]
