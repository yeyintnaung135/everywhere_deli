from django.urls import path

from apps.shops.views import ShopDetailView, ShopListCreateView

urlpatterns = [
    path("shops/", ShopListCreateView.as_view(), name="shop-list-create"),
    path("shops/<int:shop_id>/", ShopDetailView.as_view(), name="shop-detail"),
]
