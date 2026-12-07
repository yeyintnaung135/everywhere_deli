from django.db import migrations


class Migration(migrations.Migration):
    dependencies = [
        ("common", "0004_retarget_userrole_state"),
    ]

    operations = [
        migrations.SeparateDatabaseAndState(
            state_operations=[
                migrations.DeleteModel(name="UserRole"),
            ],
            database_operations=[],
        ),
    ]
