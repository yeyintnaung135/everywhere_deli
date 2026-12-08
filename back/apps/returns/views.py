from drf_spectacular.utils import OpenApiParameter, extend_schema, extend_schema_view
from rest_framework import status
from rest_framework.exceptions import NotFound
from rest_framework.views import APIView

from apps.common.pagination import StandardPagination
from apps.common.permissions import CanManageReturns, IsStaffOrAdmin
from apps.common.responses import success_response
from apps.common.schema import ERROR_RESPONSES
from apps.common.validators import get_search_param
from apps.returns.filters import RefundFilter, ReturnRequestFilter
from apps.returns.models import RefundMethod, RefundStatus, ReturnStatus
from apps.returns.selectors import (
    get_refund,
    get_return_request,
    list_refunds,
    list_refunds_for,
    list_returns,
)
from apps.returns.serializers import (
    RefundListSuccessSerializer,
    RefundSerializer,
    RefundSuccessSerializer,
    RefundWriteSerializer,
    ReturnListSuccessSerializer,
    ReturnRequestCreateSerializer,
    ReturnRequestDetailSerializer,
    ReturnRequestSerializer,
    ReturnRequestUpdateSerializer,
    ReturnStatusSerializer,
    ReturnSuccessSerializer,
)
from apps.returns.services import (
    change_return_status,
    create_refund,
    create_return_request,
    reject_return_request,
    update_return_request,
)

RETURN_QUERY_PARAMS = [
    OpenApiParameter(
        "search",
        str,
        description="Search by reason, order number, customer name, or phone.",
    ),
    OpenApiParameter(
        "status",
        str,
        description="Filter by return status.",
        enum=list(ReturnStatus.values),
    ),
    OpenApiParameter("order", int, description="Filter by order id."),
    OpenApiParameter("page", int, description="Page number."),
    OpenApiParameter("page_size", int, description="Page size, max 100."),
]

REFUND_QUERY_PARAMS = [
    OpenApiParameter(
        "search",
        str,
        description="Search by reference, note, order number, or customer name.",
    ),
    OpenApiParameter("return_request", int, description="Filter by return request id."),
    OpenApiParameter(
        "method",
        str,
        description="Filter by refund method.",
        enum=list(RefundMethod.values),
    ),
    OpenApiParameter(
        "status",
        str,
        description="Filter by refund status.",
        enum=list(RefundStatus.values),
    ),
    OpenApiParameter("reference_number", str, description="Filter by reference number contains."),
    OpenApiParameter("page", int, description="Page number."),
    OpenApiParameter("page_size", int, description="Page size, max 100."),
]


def _return_or_404(return_id):
    return_request = get_return_request(return_id)
    if return_request is None:
        raise NotFound("Return request not found.")
    return return_request


def _refund_or_404(refund_id):
    refund = get_refund(refund_id)
    if refund is None:
        raise NotFound("Refund not found.")
    return refund


@extend_schema_view(
    get=extend_schema(
        tags=["Returns"],
        operation_id="returns_list",
        summary="List returns",
        description=(
            "Search, filter, and paginate return requests. Quantity validation and "
            "open-return duplicate checks are enforced on create and update."
        ),
        parameters=RETURN_QUERY_PARAMS,
        responses={200: ReturnListSuccessSerializer, **ERROR_RESPONSES},
    ),
    post=extend_schema(
        tags=["Returns"],
        operation_id="returns_create",
        summary="Create return request",
        description=(
            "Admin, Manager, and Staff can create a return for a shipping or completed "
            "order. Returned quantity cannot exceed remaining unreturned quantity. "
            "Duplicate open returns for the same order item return 409."
        ),
        request=ReturnRequestCreateSerializer,
        responses={201: ReturnSuccessSerializer, **ERROR_RESPONSES},
    ),
)
class ReturnListCreateView(APIView):
    serializer_class = ReturnRequestSerializer

    def get_permissions(self):
        if self.request.method == "POST":
            return [CanManageReturns()]
        return [IsStaffOrAdmin()]

    def get(self, request):
        queryset = list_returns(
            search=get_search_param(request.query_params),
            status=request.query_params.get("status"),
            order=request.query_params.get("order"),
        )
        queryset = ReturnRequestFilter(request.query_params, queryset=queryset).qs
        paginator = StandardPagination()
        page = paginator.paginate_queryset(queryset, request, view=self)
        return paginator.get_paginated_response(
            ReturnRequestSerializer(page, many=True).data
        )

    def post(self, request):
        serializer = ReturnRequestCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        return_request = create_return_request(**serializer.validated_data)
        return success_response(
            ReturnRequestDetailSerializer(return_request).data,
            status=status.HTTP_201_CREATED,
        )


@extend_schema_view(
    get=extend_schema(
        tags=["Returns"],
        operation_id="returns_retrieve",
        summary="Retrieve return",
        description="Return one return request with items and refund history.",
        responses={200: ReturnSuccessSerializer, **ERROR_RESPONSES},
    ),
    patch=extend_schema(
        tags=["Returns"],
        operation_id="returns_partial_update",
        summary="Update return",
        description=(
            "Admin, Manager, and Staff can update reason and items while the return is "
            "still requested."
        ),
        request=ReturnRequestUpdateSerializer,
        responses={200: ReturnSuccessSerializer, **ERROR_RESPONSES},
    ),
)
class ReturnDetailView(APIView):
    serializer_class = ReturnRequestDetailSerializer

    def get_permissions(self):
        if self.request.method == "PATCH":
            return [CanManageReturns()]
        return [IsStaffOrAdmin()]

    def get(self, request, return_id):
        return_request = _return_or_404(return_id)
        return success_response(ReturnRequestDetailSerializer(return_request).data)

    def patch(self, request, return_id):
        return_request = _return_or_404(return_id)
        serializer = ReturnRequestUpdateSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        return_request = update_return_request(
            return_request,
            **serializer.validated_data,
        )
        return success_response(ReturnRequestDetailSerializer(return_request).data)


@extend_schema_view(
    post=extend_schema(
        tags=["Returns"],
        operation_id="returns_change_status",
        summary="Change return status",
        description=(
            "Move a return through requested -> approved -> received, or reject from "
            "requested. Recording a completed refund marks the return as refunded."
        ),
        request=ReturnStatusSerializer,
        responses={200: ReturnSuccessSerializer, **ERROR_RESPONSES},
    ),
)
class ReturnStatusView(APIView):
    permission_classes = [CanManageReturns]
    serializer_class = ReturnStatusSerializer

    def post(self, request, return_id):
        return_request = _return_or_404(return_id)
        serializer = ReturnStatusSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        return_request = change_return_status(
            return_request,
            serializer.validated_data["status"],
        )
        return success_response(ReturnRequestDetailSerializer(return_request).data)


@extend_schema_view(
    post=extend_schema(
        tags=["Returns"],
        operation_id="returns_reject",
        summary="Reject return",
        description="Reject a return that is still requested.",
        request=None,
        responses={200: ReturnSuccessSerializer, **ERROR_RESPONSES},
    ),
)
class ReturnRejectView(APIView):
    permission_classes = [CanManageReturns]
    serializer_class = ReturnRequestDetailSerializer

    def post(self, request, return_id):
        return_request = _return_or_404(return_id)
        return_request = reject_return_request(return_request)
        return success_response(ReturnRequestDetailSerializer(return_request).data)


@extend_schema_view(
    get=extend_schema(
        tags=["Returns"],
        operation_id="return_refunds_list",
        summary="List return refunds",
        description="Return refund records for one return request.",
        parameters=REFUND_QUERY_PARAMS,
        responses={200: RefundListSuccessSerializer, **ERROR_RESPONSES},
    ),
    post=extend_schema(
        tags=["Returns"],
        operation_id="return_refunds_create",
        summary="Record refund",
        description=(
            "Record a cash, KPay, or AYA Pay refund for a received return. Completed "
            "refunds move the return to refunded. Amounts that exceed the remaining "
            "refundable return value return 409."
        ),
        request=RefundWriteSerializer,
        responses={201: RefundSuccessSerializer, **ERROR_RESPONSES},
    ),
)
class ReturnRefundListCreateView(APIView):
    serializer_class = RefundSerializer

    def get_permissions(self):
        if self.request.method == "POST":
            return [CanManageReturns()]
        return [IsStaffOrAdmin()]

    def get(self, request, return_id):
        return_request = _return_or_404(return_id)
        queryset = list_refunds_for(return_request)
        queryset = RefundFilter(request.query_params, queryset=queryset).qs
        paginator = StandardPagination()
        page = paginator.paginate_queryset(queryset, request, view=self)
        return paginator.get_paginated_response(RefundSerializer(page, many=True).data)

    def post(self, request, return_id):
        return_request = _return_or_404(return_id)
        serializer = RefundWriteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        refund = create_refund(return_request, **serializer.validated_data)
        refund = get_refund(refund.id)
        return success_response(
            RefundSerializer(refund).data,
            status=status.HTTP_201_CREATED,
        )


@extend_schema_view(
    get=extend_schema(
        tags=["Returns"],
        operation_id="refunds_history",
        summary="List refunds",
        description="Search, filter, and paginate refund records.",
        parameters=REFUND_QUERY_PARAMS,
        responses={200: RefundListSuccessSerializer, **ERROR_RESPONSES},
    ),
)
class RefundHistoryView(APIView):
    permission_classes = [IsStaffOrAdmin]
    serializer_class = RefundSerializer

    def get(self, request):
        queryset = list_refunds(
            search=get_search_param(request.query_params),
            return_request=request.query_params.get("return_request"),
            method=request.query_params.get("method"),
            status=request.query_params.get("status"),
        )
        queryset = RefundFilter(request.query_params, queryset=queryset).qs
        paginator = StandardPagination()
        page = paginator.paginate_queryset(queryset, request, view=self)
        return paginator.get_paginated_response(RefundSerializer(page, many=True).data)


@extend_schema_view(
    get=extend_schema(
        tags=["Returns"],
        operation_id="refunds_retrieve",
        summary="Retrieve refund",
        responses={200: RefundSuccessSerializer, **ERROR_RESPONSES},
    ),
)
class RefundDetailView(APIView):
    permission_classes = [IsStaffOrAdmin]
    serializer_class = RefundSerializer

    def get(self, request, refund_id):
        refund = _refund_or_404(refund_id)
        return success_response(RefundSerializer(refund).data)
