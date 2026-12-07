
from django.contrib import admin
from .models import Payment


@admin.register(Payment)
class PaymentAdmin(admin.ModelAdmin):
    list_display = (
        "order",
        "amount",
        "method",
        "status",
        "paid_at",
    )

    list_filter = ("method", "status", "created_at")

    search_fields = (
        "order__order_number",
        "reference_number",
    )

    readonly_fields = ("created_at",)
