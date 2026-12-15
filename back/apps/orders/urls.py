from django.urls import path

from apps.orders.views import (
    OrderCancelView,
    OrderDetailView,
    OrderExportView,
    OrderListCreateView,
    OrderParcelPhotoView,
    OrderPaymentListCreateView,
    OrderStatsView,
    OrderStatusView,
)

urlpatterns = [
    path("orders/stats/", OrderStatsView.as_view(), name="order-stats"),
    path("orders/export/", OrderExportView.as_view(), name="order-export"),
    path("orders/", OrderListCreateView.as_view(), name="order-list-create"),
    path("orders/<int:order_id>/", OrderDetailView.as_view(), name="order-detail"),
    path("orders/<int:order_id>/status/", OrderStatusView.as_view(), name="order-status"),
    path("orders/<int:order_id>/cancel/", OrderCancelView.as_view(), name="order-cancel"),
    path(
        "orders/<int:order_id>/parcel-photo/",
        OrderParcelPhotoView.as_view(),
        name="order-parcel-photo",
    ),
    path(
        "orders/<int:order_id>/payments/",
        OrderPaymentListCreateView.as_view(),
        name="order-payment-list-create",
    ),
]
