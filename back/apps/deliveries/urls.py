from django.urls import path

from apps.deliveries.views import (
    DeliveryCancelView,
    DeliveryDetailView,
    DeliveryListCreateView,
    DeliveryPaymentDetailView,
    DeliveryPaymentHistoryView,
    DeliveryPaymentListCreateView,
    DeliveryStatusView,
)

urlpatterns = [
    path("deliveries/", DeliveryListCreateView.as_view(), name="delivery-list-create"),
    path("deliveries/<int:delivery_id>/", DeliveryDetailView.as_view(), name="delivery-detail"),
    path(
        "deliveries/<int:delivery_id>/status/",
        DeliveryStatusView.as_view(),
        name="delivery-status",
    ),
    path(
        "deliveries/<int:delivery_id>/cancel/",
        DeliveryCancelView.as_view(),
        name="delivery-cancel",
    ),
    path(
        "deliveries/<int:delivery_id>/payments/",
        DeliveryPaymentListCreateView.as_view(),
        name="delivery-payment-list-create",
    ),
    path(
        "delivery-payments/",
        DeliveryPaymentHistoryView.as_view(),
        name="delivery-payment-history",
    ),
    path(
        "delivery-payments/<int:payment_id>/",
        DeliveryPaymentDetailView.as_view(),
        name="delivery-payment-detail",
    ),
]
