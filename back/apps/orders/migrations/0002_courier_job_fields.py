from decimal import Decimal

from django.db import migrations, models
import django.db.models.deletion


def assign_legacy_shop(apps, schema_editor):
    Shop = apps.get_model("shops", "Shop")
    Order = apps.get_model("orders", "Order")
    shop, _ = Shop.objects.get_or_create(
        name="Legacy",
        defaults={
            "phone": "",
            "address": "",
            "note": "Auto-created for existing orders during courier reshape.",
            "is_active": True,
        },
    )
    Order.objects.filter(shop__isnull=True).update(shop_id=shop.id)


def noop_reverse(apps, schema_editor):
    pass


class Migration(migrations.Migration):

    dependencies = [
        ("orders", "0001_initial"),
        ("shops", "0001_initial"),
        ("customers", "0002_customer_phone2"),
    ]

    operations = [
        migrations.AddField(
            model_name="order",
            name="shop",
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.PROTECT,
                related_name="orders",
                to="shops.shop",
            ),
        ),
        migrations.AddField(
            model_name="order",
            name="pickup_date",
            field=models.DateField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name="order",
            name="payment_type",
            field=models.CharField(
                choices=[
                    ("cash_paid", "Cash Paid"),
                    ("deli_chgs_only", "Deli Chgs Only"),
                    ("package_only", "Package Only"),
                ],
                db_index=True,
                default="cash_paid",
                max_length=20,
            ),
        ),
        migrations.AddField(
            model_name="order",
            name="fulfillment_channel",
            field=models.CharField(
                choices=[
                    ("delivery", "Delivery"),
                    ("royal", "Royal"),
                    ("freelance", "Freelance"),
                    ("gate", "Gate"),
                    ("not_delivery", "Not Delivery"),
                    ("return", "Return"),
                ],
                db_index=True,
                default="delivery",
                max_length=20,
            ),
        ),
        migrations.AddField(
            model_name="order",
            name="original_amount",
            field=models.DecimalField(
                decimal_places=2,
                default=Decimal("0.00"),
                help_text="COD / goods amount payable back to the shop.",
                max_digits=14,
            ),
        ),
        migrations.AddField(
            model_name="order",
            name="other_receivable",
            field=models.DecimalField(decimal_places=2, default=Decimal("0.00"), max_digits=14),
        ),
        migrations.AddField(
            model_name="order",
            name="other_payable",
            field=models.DecimalField(decimal_places=2, default=Decimal("0.00"), max_digits=14),
        ),
        migrations.AddField(
            model_name="order",
            name="cash_receive",
            field=models.DecimalField(decimal_places=2, default=Decimal("0.00"), max_digits=14),
        ),
        migrations.AddField(
            model_name="order",
            name="cash_received_from_royal",
            field=models.DecimalField(decimal_places=2, default=Decimal("0.00"), max_digits=14),
        ),
        migrations.AddField(
            model_name="order",
            name="royal_amount",
            field=models.DecimalField(decimal_places=2, default=Decimal("0.00"), max_digits=14),
        ),
        migrations.AddField(
            model_name="order",
            name="royal_receive_date",
            field=models.DateField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name="order",
            name="royal_payment_status",
            field=models.CharField(blank=True, max_length=30),
        ),
        migrations.AddField(
            model_name="order",
            name="royal_receive_amount",
            field=models.DecimalField(decimal_places=2, default=Decimal("0.00"), max_digits=14),
        ),
        migrations.AddField(
            model_name="order",
            name="cash_paid_at",
            field=models.DateField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name="order",
            name="cash_paid_amount",
            field=models.DecimalField(decimal_places=2, default=Decimal("0.00"), max_digits=14),
        ),
        migrations.AlterField(
            model_name="order",
            name="total_amount",
            field=models.DecimalField(
                decimal_places=2,
                default=0,
                help_text="Amount to collect from the receiver.",
                max_digits=14,
            ),
        ),
        migrations.RunPython(assign_legacy_shop, noop_reverse),
    ]
