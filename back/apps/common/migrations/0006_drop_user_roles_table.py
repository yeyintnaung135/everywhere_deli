from django.db import migrations


def drop_user_roles_table(apps, schema_editor):
    with schema_editor.connection.cursor() as cursor:
        cursor.execute("DROP TABLE IF EXISTS user_roles")


def noop_reverse(apps, schema_editor):
    return


class Migration(migrations.Migration):
    atomic = False

    dependencies = [
        ("common", "0005_remove_userrole_model"),
        ("accounts", "0003_retarget_user_fks"),
    ]

    operations = [
        migrations.RunPython(drop_user_roles_table, noop_reverse),
    ]
