from drf_spectacular.utils import OpenApiParameter, extend_schema, extend_schema_view
from rest_framework.exceptions import NotFound
from rest_framework.views import APIView

from apps.common.pagination import StandardPagination
from apps.common.permissions import IsStaffOrAdmin
from apps.common.responses import success_response
from apps.common.schema import ERROR_RESPONSES
from apps.common.validators import get_search_param
from apps.payments.filters import PaymentFilter
from apps.payments.models import PaymentMethod, PaymentStatus
from apps.payments.selectors import get_payment, list_payments
from apps.payments.serializers import (
    PaymentListSuccessSerializer,
    PaymentSerializer,
    PaymentSuccessSerializer,
)

PAYMENT_QUERY_PARAMS = [
    OpenApiParameter("search", str, description="Search by reference, note, order number, or customer name."),
    OpenApiParameter("order", int, description="Filter by order id."),
    OpenApiParameter("method", str, description="Filter by payment method.", enum=list(PaymentMethod.values)),
    OpenApiParameter("status", str, description="Filter by payment status.", enum=list(PaymentStatus.values)),
    OpenApiParameter("reference_number", str, description="Filter by reference number contains."),
    OpenApiParameter("page", int, description="Page number."),
    OpenApiParameter("page_size", int, description="Page size, max 100."),
]


def _payment_or_404(payment_id):
    payment = get_payment(payment_id)
    if payment is None:
        raise NotFound("Payment not found.")
    return payment


@extend_schema_view(
    get=extend_schema(
        tags=["Payments"],
        operation_id="payments_list",
        summary="List payments",
        description="Search, filter, and paginate customer order payment history.",
        parameters=PAYMENT_QUERY_PARAMS,
        responses={200: PaymentListSuccessSerializer, **ERROR_RESPONSES},
    ),
)
class PaymentListView(APIView):
    permission_classes = [IsStaffOrAdmin]
    serializer_class = PaymentSerializer

    def get(self, request):
        queryset = list_payments(
            search=get_search_param(request.query_params),
            order=request.query_params.get("order"),
            method=request.query_params.get("method"),
            status=request.query_params.get("status"),
        )
        queryset = PaymentFilter(request.query_params, queryset=queryset).qs
        paginator = StandardPagination()
        page = paginator.paginate_queryset(queryset, request, view=self)
        return paginator.get_paginated_response(PaymentSerializer(page, many=True).data)


@extend_schema_view(
    get=extend_schema(
        tags=["Payments"],
        operation_id="payments_retrieve",
        summary="Retrieve payment",
        responses={200: PaymentSuccessSerializer, **ERROR_RESPONSES},
    ),
)
class PaymentDetailView(APIView):
    permission_classes = [IsStaffOrAdmin]
    serializer_class = PaymentSerializer

    def get(self, request, payment_id):
        payment = _payment_or_404(payment_id)
        return success_response(PaymentSerializer(payment).data)
