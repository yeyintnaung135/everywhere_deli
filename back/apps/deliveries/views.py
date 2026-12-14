from drf_spectacular.utils import OpenApiParameter, extend_schema, extend_schema_view
from rest_framework import status
from rest_framework.exceptions import NotFound
from rest_framework.views import APIView

from apps.common.pagination import StandardPagination
from apps.common.permissions import CanManageDeliveries, IsStaffOrAdmin
from apps.common.responses import success_response
from apps.common.schema import ERROR_RESPONSES
from apps.common.validators import get_search_param
from apps.deliveries.filters import DeliveryFilter, DeliveryPaymentFilter
from apps.deliveries.models import (
    DeliveryPaymentMethod,
    DeliveryPaymentStatus,
    DeliveryProvider,
    DeliveryStatus,
)
from apps.deliveries.selectors import (
    get_delivery,
    get_delivery_payment,
    list_deliveries,
    list_delivery_payments,
    list_delivery_payments_for,
)
from apps.deliveries.serializers import (
    DeliveryCreateSerializer,
    DeliveryDetailSerializer,
    DeliveryListSuccessSerializer,
    DeliveryPaymentListSuccessSerializer,
    DeliveryPaymentSerializer,
    DeliveryPaymentSuccessSerializer,
    DeliveryPaymentWriteSerializer,
    DeliverySerializer,
    DeliveryStatusSerializer,
    DeliverySuccessSerializer,
    DeliveryUpdateSerializer,
)
from apps.deliveries.services import (
    cancel_delivery,
    change_delivery_status,
    create_delivery,
    create_delivery_payment,
    update_delivery,
)

DELIVERY_QUERY_PARAMS = [
    OpenApiParameter(
        "search",
        str,
        description="Search by order number, customer name, phone, tracking, rider, or note.",
    ),
    OpenApiParameter(
        "status",
        str,
        description="Filter by delivery status.",
        enum=list(DeliveryStatus.values),
    ),
    OpenApiParameter(
        "provider",
        str,
        description="Filter by delivery provider.",
        enum=list(DeliveryProvider.values),
    ),
    OpenApiParameter(
        "payment_status",
        str,
        description="Filter by derived unpaid, partial, or paid provider-charge state.",
        enum=["unpaid", "partial", "paid"],
    ),
    OpenApiParameter("order", int, description="Filter by order id."),
    OpenApiParameter("tracking_number", str, description="Filter by tracking number contains."),
    OpenApiParameter(
        "created_from",
        str,
        description="Include deliveries created on or after this date (YYYY-MM-DD).",
    ),
    OpenApiParameter(
        "created_to",
        str,
        description="Include deliveries created on or before this date (YYYY-MM-DD).",
    ),
    OpenApiParameter("page", int, description="Page number."),
    OpenApiParameter("page_size", int, description="Page size, max 100."),
]

DELIVERY_PAYMENT_QUERY_PARAMS = [
    OpenApiParameter(
        "search",
        str,
        description="Search by reference, note, order number, tracking, or customer name.",
    ),
    OpenApiParameter("delivery", int, description="Filter by delivery id."),
    OpenApiParameter(
        "method",
        str,
        description="Filter by payment method.",
        enum=list(DeliveryPaymentMethod.values),
    ),
    OpenApiParameter(
        "status",
        str,
        description="Filter by payment status.",
        enum=list(DeliveryPaymentStatus.values),
    ),
    OpenApiParameter("reference_number", str, description="Filter by reference number contains."),
    OpenApiParameter("page", int, description="Page number."),
    OpenApiParameter("page_size", int, description="Page size, max 100."),
]


def _delivery_or_404(delivery_id):
    delivery = get_delivery(delivery_id)
    if delivery is None:
        raise NotFound("Delivery not found.")
    return delivery


def _delivery_payment_or_404(payment_id):
    payment = get_delivery_payment(payment_id)
    if payment is None:
        raise NotFound("Delivery payment not found.")
    return payment


@extend_schema_view(
    get=extend_schema(
        tags=["Deliveries"],
        operation_id="deliveries_list",
        summary="List deliveries",
        description=(
            "Search, filter, and paginate deliveries. Provider payment status is derived "
            "from completed DeliveryPayment rows."
        ),
        parameters=DELIVERY_QUERY_PARAMS,
        responses={200: DeliveryListSuccessSerializer, **ERROR_RESPONSES},
    ),
    post=extend_schema(
        tags=["Deliveries"],
        operation_id="deliveries_create",
        summary="Assign delivery",
        description=(
            "Admin, Manager, and Staff can assign Royal or Biker to an order, including "
            "tracking, rider details, and provider charge. Each order can have one delivery."
        ),
        request=DeliveryCreateSerializer,
        responses={201: DeliverySuccessSerializer, **ERROR_RESPONSES},
    ),
)
class DeliveryListCreateView(APIView):
    serializer_class = DeliverySerializer

    def get_permissions(self):
        if self.request.method == "POST":
            return [CanManageDeliveries()]
        return [IsStaffOrAdmin()]

    def get(self, request):
        queryset = list_deliveries(
            search=get_search_param(request.query_params),
            status=request.query_params.get("status"),
            provider=request.query_params.get("provider"),
            order=request.query_params.get("order"),
            payment_status=request.query_params.get("payment_status"),
        )
        queryset = DeliveryFilter(request.query_params, queryset=queryset).qs
        paginator = StandardPagination()
        page = paginator.paginate_queryset(queryset, request, view=self)
        return paginator.get_paginated_response(DeliverySerializer(page, many=True).data)

    def post(self, request):
        serializer = DeliveryCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        delivery = create_delivery(**serializer.validated_data)
        return success_response(
            DeliveryDetailSerializer(delivery).data,
            status=status.HTTP_201_CREATED,
        )


@extend_schema_view(
    get=extend_schema(
        tags=["Deliveries"],
        operation_id="deliveries_retrieve",
        summary="Retrieve delivery",
        description="Return one delivery with assignment details, derived charge state, and provider payment history.",
        responses={200: DeliverySuccessSerializer, **ERROR_RESPONSES},
    ),
    patch=extend_schema(
        tags=["Deliveries"],
        operation_id="deliveries_partial_update",
        summary="Update delivery",
        description=(
            "Admin, Manager, and Staff can update tracking, rider, provider, and charge. "
            "Status changes must follow the delivery workflow."
        ),
        request=DeliveryUpdateSerializer,
        responses={200: DeliverySuccessSerializer, **ERROR_RESPONSES},
    ),
)
class DeliveryDetailView(APIView):
    serializer_class = DeliveryDetailSerializer

    def get_permissions(self):
        if self.request.method == "PATCH":
            return [CanManageDeliveries()]
        return [IsStaffOrAdmin()]

    def get(self, request, delivery_id):
        delivery = _delivery_or_404(delivery_id)
        return success_response(DeliveryDetailSerializer(delivery).data)

    def patch(self, request, delivery_id):
        delivery = _delivery_or_404(delivery_id)
        serializer = DeliveryUpdateSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        delivery = update_delivery(delivery, **serializer.validated_data)
        return success_response(DeliveryDetailSerializer(delivery).data)


@extend_schema_view(
    post=extend_schema(
        tags=["Deliveries"],
        operation_id="deliveries_change_status",
        summary="Change delivery status",
        description=(
            "Move a delivery through pending, assigned, picked up, in transit, delivered, "
            "failed, returned, or cancelled."
        ),
        request=DeliveryStatusSerializer,
        responses={200: DeliverySuccessSerializer, **ERROR_RESPONSES},
    ),
)
class DeliveryStatusView(APIView):
    permission_classes = [CanManageDeliveries]
    serializer_class = DeliveryStatusSerializer

    def post(self, request, delivery_id):
        delivery = _delivery_or_404(delivery_id)
        serializer = DeliveryStatusSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        delivery = change_delivery_status(delivery, serializer.validated_data["status"])
        return success_response(DeliveryDetailSerializer(delivery).data)


@extend_schema_view(
    post=extend_schema(
        tags=["Deliveries"],
        operation_id="deliveries_cancel",
        summary="Cancel delivery",
        description="Cancel from pending, assigned, picked up, in transit, or failed. Delivered and returned deliveries cannot be cancelled.",
        request=None,
        responses={200: DeliverySuccessSerializer, **ERROR_RESPONSES},
    ),
)
class DeliveryCancelView(APIView):
    permission_classes = [CanManageDeliveries]
    serializer_class = DeliveryDetailSerializer

    def post(self, request, delivery_id):
        delivery = _delivery_or_404(delivery_id)
        delivery = cancel_delivery(delivery)
        return success_response(DeliveryDetailSerializer(delivery).data)


@extend_schema_view(
    get=extend_schema(
        tags=["Deliveries"],
        operation_id="delivery_payments_list",
        summary="List delivery payments",
        description="Return manual provider payment history for one delivery.",
        parameters=DELIVERY_PAYMENT_QUERY_PARAMS,
        responses={200: DeliveryPaymentListSuccessSerializer, **ERROR_RESPONSES},
    ),
    post=extend_schema(
        tags=["Deliveries"],
        operation_id="delivery_payments_create",
        summary="Record delivery payment",
        description=(
            "Record a cash, KPay, or AYA Pay provider payment. Royal AYA Pay charges are "
            "entered manually. Partial payments are allowed. Amounts that exceed the "
            "remaining provider charge return 409."
        ),
        request=DeliveryPaymentWriteSerializer,
        responses={201: DeliveryPaymentSuccessSerializer, **ERROR_RESPONSES},
    ),
)
class DeliveryPaymentListCreateView(APIView):
    serializer_class = DeliveryPaymentSerializer

    def get_permissions(self):
        if self.request.method == "POST":
            return [CanManageDeliveries()]
        return [IsStaffOrAdmin()]

    def get(self, request, delivery_id):
        delivery = _delivery_or_404(delivery_id)
        queryset = list_delivery_payments_for(delivery)
        queryset = DeliveryPaymentFilter(request.query_params, queryset=queryset).qs
        paginator = StandardPagination()
        page = paginator.paginate_queryset(queryset, request, view=self)
        return paginator.get_paginated_response(
            DeliveryPaymentSerializer(page, many=True).data
        )

    def post(self, request, delivery_id):
        delivery = _delivery_or_404(delivery_id)
        serializer = DeliveryPaymentWriteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        payment = create_delivery_payment(delivery, **serializer.validated_data)
        payment = get_delivery_payment(payment.id)
        return success_response(
            DeliveryPaymentSerializer(payment).data,
            status=status.HTTP_201_CREATED,
        )


@extend_schema_view(
    get=extend_schema(
        tags=["Deliveries"],
        operation_id="delivery_payments_history",
        summary="List provider payments",
        description="Search, filter, and paginate manual delivery provider payment history.",
        parameters=DELIVERY_PAYMENT_QUERY_PARAMS,
        responses={200: DeliveryPaymentListSuccessSerializer, **ERROR_RESPONSES},
    ),
)
class DeliveryPaymentHistoryView(APIView):
    permission_classes = [IsStaffOrAdmin]
    serializer_class = DeliveryPaymentSerializer

    def get(self, request):
        queryset = list_delivery_payments(
            search=get_search_param(request.query_params),
            delivery=request.query_params.get("delivery"),
            method=request.query_params.get("method"),
            status=request.query_params.get("status"),
        )
        queryset = DeliveryPaymentFilter(request.query_params, queryset=queryset).qs
        paginator = StandardPagination()
        page = paginator.paginate_queryset(queryset, request, view=self)
        return paginator.get_paginated_response(
            DeliveryPaymentSerializer(page, many=True).data
        )


@extend_schema_view(
    get=extend_schema(
        tags=["Deliveries"],
        operation_id="delivery_payments_retrieve",
        summary="Retrieve provider payment",
        responses={200: DeliveryPaymentSuccessSerializer, **ERROR_RESPONSES},
    ),
)
class DeliveryPaymentDetailView(APIView):
    permission_classes = [IsStaffOrAdmin]
    serializer_class = DeliveryPaymentSerializer

    def get(self, request, payment_id):
        payment = _delivery_payment_or_404(payment_id)
        return success_response(DeliveryPaymentSerializer(payment).data)
