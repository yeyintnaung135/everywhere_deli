
from django.contrib import admin
from .models import Product


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "sku",
        "name",
        "price",
        "is_active",
        "created_at",
    )

    list_filter = ("is_active", "created_at")

    search_fields = (
        "sku",
        "name",
    )

    readonly_fields = (
        "created_at",
        "updated_at",
    )

    list_editable = (
        "price",
        "is_active",
    )

    list_per_page = 20
