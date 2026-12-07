from django.urls import path

from apps.returns.views import (
    RefundDetailView,
    RefundHistoryView,
    ReturnDetailView,
    ReturnListCreateView,
    ReturnRefundListCreateView,
    ReturnRejectView,
    ReturnStatusView,
)

urlpatterns = [
    path("returns/", ReturnListCreateView.as_view(), name="return-list-create"),
    path("returns/<int:return_id>/", ReturnDetailView.as_view(), name="return-detail"),
    path(
        "returns/<int:return_id>/status/",
        ReturnStatusView.as_view(),
        name="return-status",
    ),
    path(
        "returns/<int:return_id>/reject/",
        ReturnRejectView.as_view(),
        name="return-reject",
    ),
    path(
        "returns/<int:return_id>/refunds/",
        ReturnRefundListCreateView.as_view(),
        name="return-refund-list-create",
    ),
    path("refunds/", RefundHistoryView.as_view(), name="refund-history"),
    path("refunds/<int:refund_id>/", RefundDetailView.as_view(), name="refund-detail"),
]
