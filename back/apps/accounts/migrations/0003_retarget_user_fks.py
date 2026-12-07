from django.db import migrations


def _fk_target(cursor, table, column):
    cursor.execute(
        """
        SELECT CONSTRAINT_NAME, REFERENCED_TABLE_NAME
        FROM information_schema.KEY_COLUMN_USAGE
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_NAME = %s
          AND COLUMN_NAME = %s
          AND REFERENCED_TABLE_NAME IS NOT NULL
        """,
        [table, column],
    )
    return cursor.fetchone()


def _retarget(cursor, table, column, new_constraint, new_table):
    current = _fk_target(cursor, table, column)
    if current is None:
        cursor.execute(
            f"""
            ALTER TABLE {table}
            ADD CONSTRAINT {new_constraint}
            FOREIGN KEY ({column}) REFERENCES {new_table}(id)
            """
        )
        return
    constraint_name, referenced = current
    if referenced == new_table:
        return
    cursor.execute(f"ALTER TABLE {table} DROP FOREIGN KEY {constraint_name}")
    cursor.execute(
        f"""
        ALTER TABLE {table}
        ADD CONSTRAINT {new_constraint}
        FOREIGN KEY ({column}) REFERENCES {new_table}(id)
        """
    )


def retarget_user_foreign_keys(apps, schema_editor):
    if schema_editor.connection.vendor != "mysql":
        return
    with schema_editor.connection.cursor() as cursor:
        _retarget(
            cursor,
            "token_blacklist_outstandingtoken",
            "user_id",
            "token_blacklist_outs_user_id_fk_users",
            "users",
        )
        _retarget(
            cursor,
            "django_admin_log",
            "user_id",
            "django_admin_log_user_id_fk_users",
            "users",
        )
        _retarget(
            cursor,
            "user_roles",
            "user_id",
            "user_roles_user_id_fk_users",
            "users",
        )


def restore_user_foreign_keys(apps, schema_editor):
    if schema_editor.connection.vendor != "mysql":
        return
    with schema_editor.connection.cursor() as cursor:
        _retarget(
            cursor,
            "token_blacklist_outstandingtoken",
            "user_id",
            "token_blacklist_outs_user_id_83bc629a_fk_auth_user",
            "auth_user",
        )
        _retarget(
            cursor,
            "django_admin_log",
            "user_id",
            "django_admin_log_user_id_c564eba6_fk_auth_user_id",
            "auth_user",
        )
        _retarget(
            cursor,
            "user_roles",
            "user_id",
            "user_roles_user_id_9d9f8dbb_fk_auth_user_id",
            "auth_user",
        )


class Migration(migrations.Migration):
    dependencies = [
        ("accounts", "0002_copy_auth_users"),
        ("admin", "0003_logentry_add_action_flag_choices"),
        ("token_blacklist", "0013_alter_blacklistedtoken_options_and_more"),
    ]

    operations = [
        migrations.RunPython(retarget_user_foreign_keys, restore_user_foreign_keys),
    ]
