from django.urls import path

from apps.products.views import ProductDetailView, ProductListCreateView

urlpatterns = [
    path("products/", ProductListCreateView.as_view(), name="product-list-create"),
    path("products/<int:product_id>/", ProductDetailView.as_view(), name="product-detail"),
]
