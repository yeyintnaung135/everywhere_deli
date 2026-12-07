from django.contrib import admin
from .models import Delivery, DeliveryPayment


class DeliveryPaymentInline(admin.TabularInline):
    model = DeliveryPayment
    extra = 0


@admin.register(Delivery)
class DeliveryAdmin(admin.ModelAdmin):
    list_display = (
        "order",
        "provider",
        "provider_charge",
        "status",
        "created_at",
    )
    list_filter = ("provider", "status", "created_at")
    search_fields = (
        "order__order_number",
        "tracking_number",
        "rider_name",
        "rider_phone",
    )
    inlines = [DeliveryPaymentInline]


@admin.register(DeliveryPayment)
class DeliveryPaymentAdmin(admin.ModelAdmin):
    list_display = (
        "delivery",
        "amount",
        "method",
        "status",
        "paid_at",
    )
    list_filter = ("method", "status", "created_at")
    search_fields = (
        "delivery__order__order_number",
        "reference_number",
    )