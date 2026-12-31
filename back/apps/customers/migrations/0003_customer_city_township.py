from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("customers", "0002_customer_phone2"),
    ]

    operations = [
        migrations.AddField(
            model_name="customer",
            name="city",
            field=models.CharField(blank=True, default="Yangon", max_length=100),
        ),
        migrations.AddField(
            model_name="customer",
            name="township",
            field=models.CharField(blank=True, default="Yangon", max_length=100),
        ),
    ]
