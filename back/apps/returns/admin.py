from django.contrib import admin

from apps.returns.models import Refund, ReturnItem, ReturnRequest


class ReturnItemInline(admin.TabularInline):
    model = ReturnItem
    extra = 0


class RefundInline(admin.TabularInline):
    model = Refund
    extra = 0


@admin.register(ReturnRequest)
class ReturnRequestAdmin(admin.ModelAdmin):
    list_display = ("id", "order", "status", "created_at")
    list_filter = ("status", "created_at")
    search_fields = (
        "order__order_number",
        "reason",
        "order__customer__name",
        "order__customer__phone",
    )
    inlines = [ReturnItemInline, RefundInline]


@admin.register(ReturnItem)
class ReturnItemAdmin(admin.ModelAdmin):
    list_display = ("return_request", "order_item", "quantity")
    search_fields = (
        "return_request__order__order_number",
        "order_item__product_name",
    )


@admin.register(Refund)
class RefundAdmin(admin.ModelAdmin):
    list_display = (
        "return_request",
        "amount",
        "method",
        "status",
        "refunded_at",
    )
    list_filter = ("method", "status", "created_at")
    search_fields = (
        "return_request__order__order_number",
        "reference_number",
    )
