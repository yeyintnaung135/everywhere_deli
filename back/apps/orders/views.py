from django.http import HttpResponse
from drf_spectacular.utils import OpenApiParameter, extend_schema, extend_schema_view
from rest_framework import status
from rest_framework.exceptions import NotFound
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.renderers import JSONRenderer
from rest_framework.views import APIView

from apps.common.pagination import StandardPagination
from apps.common.permissions import CanManageOrders, IsAdminRole, IsStaffOrAdmin
from apps.common.responses import success_response
from apps.common.schema import ERROR_RESPONSES
from apps.common.validators import get_optional_date_param, get_search_param
from apps.orders.export import (
    XLSX_CONTENT_TYPE,
    XlsxRenderer,
    export_filename,
    orders_workbook_bytes,
)
from apps.orders.filters import OrderFilter
from apps.orders.models import FulfillmentChannel, OrderPaymentType, OrderStatus
from apps.orders.selectors import (
    cash_delivery_revenue,
    get_order,
    list_orders,
    outstanding_debt,
    total_collect_amount,
    total_royal_charges,
)
from apps.orders.serializers import (
    OrderCreateSerializer,
    OrderDetailSerializer,
    OrderListSuccessSerializer,
    OrderParcelPhotoSerializer,
    OrderSerializer,
    OrderStatsSuccessSerializer,
    OrderStatusSerializer,
    OrderSuccessSerializer,
    OrderUpdateSerializer,
)
from apps.orders.validators import parse_order_status
from apps.orders.services import (
    cancel_order,
    change_order_status,
    clear_order_parcel_photo,
    create_order,
    set_order_parcel_photo,
    update_order,
)
from apps.payments.filters import PaymentFilter
from apps.payments.selectors import list_order_payments
from apps.payments.serializers import (
    PaymentListSuccessSerializer,
    PaymentSerializer,
    PaymentSuccessSerializer,
    PaymentWriteSerializer,
)
from apps.payments.services import create_payment

ORDER_QUERY_PARAMS = [
    OpenApiParameter(
        "search",
        str,
        description="Search by order number, shop, customer name/phone, or note.",
    ),
    OpenApiParameter("status", str, description="Filter by order status.", enum=list(OrderStatus.values)),
    OpenApiParameter(
        "exclude_status",
        str,
        description="Exclude orders with this status (ignored when status is set).",
        enum=list(OrderStatus.values),
    ),
    OpenApiParameter(
        "payment_status",
        str,
        description="Filter by derived unpaid, partial, or paid state.",
        enum=["unpaid", "partial", "paid"],
    ),
    OpenApiParameter(
        "payment_type",
        str,
        description="Filter by payment type.",
        enum=list(OrderPaymentType.values),
    ),
    OpenApiParameter(
        "fulfillment_channel",
        str,
        description="Filter by fulfillment channel.",
        enum=list(FulfillmentChannel.values),
    ),
    OpenApiParameter("customer", int, description="Filter by customer id."),
    OpenApiParameter("shop", int, description="Filter by shop id."),
    OpenApiParameter("order_number", str, description="Filter by order number contains."),
    OpenApiParameter(
        "created_from",
        str,
        description="Include orders created on or after this date (YYYY-MM-DD).",
    ),
    OpenApiParameter(
        "created_to",
        str,
        description="Include orders created on or before this date (YYYY-MM-DD).",
    ),
    OpenApiParameter("page", int, description="Page number."),
    OpenApiParameter("page_size", int, description="Page size, max 100."),
]

ORDER_EXPORT_QUERY_PARAMS = [
    param
    for param in ORDER_QUERY_PARAMS
    if param.name not in {"page", "page_size"}
]

PAYMENT_QUERY_PARAMS = [
    OpenApiParameter("search", str, description="Search by reference, note, order number, or customer name."),
    OpenApiParameter("method", str, description="Filter by payment method."),
    OpenApiParameter("status", str, description="Filter by payment status."),
    OpenApiParameter("page", int, description="Page number."),
    OpenApiParameter("page_size", int, description="Page size, max 100."),
]


def _order_or_404(order_id):
    order = get_order(order_id)
    if order is None:
        raise NotFound("Order not found.")
    return order


def _order_payload(order, request, *, detail=True):
    serializer_class = OrderDetailSerializer if detail else OrderSerializer
    return serializer_class(order, context={"request": request}).data


@extend_schema_view(
    get=extend_schema(
        tags=["Orders"],
        operation_id="orders_list",
        summary="List orders",
        description="Search, filter, and paginate orders. Payment status is derived from completed payments.",
        parameters=ORDER_QUERY_PARAMS,
        responses={200: OrderListSuccessSerializer, **ERROR_RESPONSES},
    ),
    post=extend_schema(
        tags=["Orders"],
        operation_id="orders_create",
        summary="Create order",
        description=(
            "Admin, Manager, and Staff can create delivery jobs. Provide shop + receiver "
            "with original_amount/delivery_fee, or optional legacy product items."
        ),
        request=OrderCreateSerializer,
        responses={201: OrderSuccessSerializer, **ERROR_RESPONSES},
    ),
)
@extend_schema_view(
    get=extend_schema(
        tags=["Orders"],
        operation_id="orders_stats",
        summary="Order stats",
        description=(
            "Dashboard stats. total_revenue is the sum of delivery fees for "
            "non-cancelled orders that have at least one completed Cash payment. "
            "outstanding_debt is the sum of original amounts for non-cancelled "
            "orders with no shop settlement date (cash_paid_at). "
            "total_collect_amount is the sum of collect amounts for all "
            "non-cancelled orders. total_royal_charges is the sum of "
            "royal_amount for non-cancelled royal-channel orders. "
            "Optional created_from / created_to "
            "(YYYY-MM-DD) limit stats to orders created in that range."
        ),
        parameters=[
            OpenApiParameter(
                "created_from",
                str,
                description="Include orders created on or after this date (YYYY-MM-DD).",
            ),
            OpenApiParameter(
                "created_to",
                str,
                description="Include orders created on or before this date (YYYY-MM-DD).",
            ),
        ],
        responses={200: OrderStatsSuccessSerializer, **ERROR_RESPONSES},
    ),
)
class OrderStatsView(APIView):
    permission_classes = [IsStaffOrAdmin]

    def get(self, request):
        created_from = get_optional_date_param(request.query_params, "created_from")
        created_to = get_optional_date_param(request.query_params, "created_to")
        return success_response(
            {
                "total_revenue": cash_delivery_revenue(
                    created_from=created_from,
                    created_to=created_to,
                ),
                "outstanding_debt": outstanding_debt(
                    created_from=created_from,
                    created_to=created_to,
                ),
                "total_collect_amount": total_collect_amount(
                    created_from=created_from,
                    created_to=created_to,
                ),
                "total_royal_charges": total_royal_charges(
                    created_from=created_from,
                    created_to=created_to,
                ),
            },
        )


@extend_schema_view(
    get=extend_schema(
        tags=["Orders"],
        operation_id="orders_export",
        summary="Export orders to Excel",
        description=(
            "Download a filtered orders spreadsheet (.xlsx). Uses the same filters "
            "as the order list. Not paginated; returns a file attachment."
        ),
        parameters=ORDER_EXPORT_QUERY_PARAMS,
        responses={200: bytes, **ERROR_RESPONSES},
    ),
)
class OrderExportView(APIView):
    permission_classes = [IsStaffOrAdmin]
    renderer_classes = [XlsxRenderer, JSONRenderer]

    def get(self, request):
        created_from = get_optional_date_param(request.query_params, "created_from")
        created_to = get_optional_date_param(request.query_params, "created_to")
        queryset = list_orders(
            search=get_search_param(request.query_params),
            status=parse_order_status(request.query_params.get("status")),
            exclude_status=parse_order_status(
                request.query_params.get("exclude_status"),
                field_name="exclude_status",
            ),
            payment_status=request.query_params.get("payment_status"),
            customer=request.query_params.get("customer"),
            shop=request.query_params.get("shop"),
            payment_type=request.query_params.get("payment_type"),
            fulfillment_channel=request.query_params.get("fulfillment_channel"),
        )
        queryset = OrderFilter(request.query_params, queryset=queryset).qs
        content = orders_workbook_bytes(queryset)
        filename = export_filename(
            created_from=created_from,
            created_to=created_to,
        )
        response = HttpResponse(content, content_type=XLSX_CONTENT_TYPE)
        response["Content-Disposition"] = f'attachment; filename="{filename}"'
        return response


class OrderListCreateView(APIView):
    serializer_class = OrderSerializer

    def get_permissions(self):
        if self.request.method == "POST":
            return [CanManageOrders()]
        return [IsStaffOrAdmin()]

    def get(self, request):
        queryset = list_orders(
            search=get_search_param(request.query_params),
            status=parse_order_status(request.query_params.get("status")),
            exclude_status=parse_order_status(
                request.query_params.get("exclude_status"),
                field_name="exclude_status",
            ),
            payment_status=request.query_params.get("payment_status"),
            customer=request.query_params.get("customer"),
            shop=request.query_params.get("shop"),
            payment_type=request.query_params.get("payment_type"),
            fulfillment_channel=request.query_params.get("fulfillment_channel"),
        )
        queryset = OrderFilter(request.query_params, queryset=queryset).qs
        paginator = StandardPagination()
        page = paginator.paginate_queryset(queryset, request, view=self)
        return paginator.get_paginated_response(
            OrderSerializer(page, many=True, context={"request": request}).data
        )

    def post(self, request):
        serializer = OrderCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        order = create_order(**serializer.validated_data)
        return success_response(
            _order_payload(order, request),
            status=status.HTTP_201_CREATED,
        )


@extend_schema_view(
    get=extend_schema(
        tags=["Orders"],
        operation_id="orders_retrieve",
        summary="Retrieve order",
        description="Return one order with items, derived payment state, and payment history.",
        responses={200: OrderSuccessSerializer, **ERROR_RESPONSES},
    ),
    patch=extend_schema(
        tags=["Orders"],
        operation_id="orders_partial_update",
        summary="Update order",
        description=(
            "Admin only. Update delivery jobs including shop, receiver, "
            "amounts, channel, note, settlement, and status."
        ),
        request=OrderUpdateSerializer,
        responses={200: OrderSuccessSerializer, **ERROR_RESPONSES},
    ),
)
class OrderDetailView(APIView):
    serializer_class = OrderDetailSerializer

    def get_permissions(self):
        if self.request.method == "PATCH":
            return [IsAdminRole()]
        return [IsStaffOrAdmin()]

    def get(self, request, order_id):
        order = _order_or_404(order_id)
        return success_response(_order_payload(order, request))

    def patch(self, request, order_id):
        order = _order_or_404(order_id)
        serializer = OrderUpdateSerializer(
            data=request.data,
            partial=True,
            context={"order": order},
        )
        serializer.is_valid(raise_exception=True)
        order = update_order(order, **serializer.validated_data)
        return success_response(_order_payload(order, request))


@extend_schema_view(
    post=extend_schema(
        tags=["Orders"],
        operation_id="orders_change_status",
        summary="Change order status",
        description="Admin only. Set order status to any valid value (pending, confirmed, processing, shipping, completed, cancelled).",
        request=OrderStatusSerializer,
        responses={200: OrderSuccessSerializer, **ERROR_RESPONSES},
    ),
)
class OrderStatusView(APIView):
    permission_classes = [IsAdminRole]
    serializer_class = OrderStatusSerializer

    def post(self, request, order_id):
        order = _order_or_404(order_id)
        serializer = OrderStatusSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        order = change_order_status(order, serializer.validated_data["status"])
        return success_response(_order_payload(order, request))


@extend_schema_view(
    post=extend_schema(
        tags=["Orders"],
        operation_id="orders_cancel",
        summary="Cancel order",
        description=(
            "Admin only. Set order status to cancelled. "
            "Completed orders cannot be cancelled."
        ),
        request=None,
        responses={200: OrderSuccessSerializer, **ERROR_RESPONSES},
    ),
)
class OrderCancelView(APIView):
    permission_classes = [IsAdminRole]
    serializer_class = OrderDetailSerializer

    def post(self, request, order_id):
        order = _order_or_404(order_id)
        order = cancel_order(order)
        return success_response(_order_payload(order, request))


@extend_schema_view(
    post=extend_schema(
        tags=["Orders"],
        operation_id="orders_upload_parcel_photo",
        summary="Upload parcel photo",
        description=(
            "Upload or replace the single parcel photo. JPEG, PNG, or WebP only. Max 5MB."
        ),
        request=OrderParcelPhotoSerializer,
        responses={200: OrderSuccessSerializer, **ERROR_RESPONSES},
    ),
    delete=extend_schema(
        tags=["Orders"],
        operation_id="orders_delete_parcel_photo",
        summary="Delete parcel photo",
        description="Remove the parcel photo from the order.",
        responses={200: OrderSuccessSerializer, **ERROR_RESPONSES},
    ),
)
class OrderParcelPhotoView(APIView):
    permission_classes = [IsAdminRole]
    serializer_class = OrderParcelPhotoSerializer
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def post(self, request, order_id):
        order = _order_or_404(order_id)
        serializer = OrderParcelPhotoSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        order = set_order_parcel_photo(
            order,
            serializer.validated_data["parcel_photo"],
        )
        return success_response(_order_payload(order, request))

    def delete(self, request, order_id):
        order = _order_or_404(order_id)
        order = clear_order_parcel_photo(order)
        return success_response(_order_payload(order, request))


@extend_schema_view(
    get=extend_schema(
        tags=["Payments"],
        operation_id="order_payments_list",
        summary="List order payments",
        description="Return payment history for one order.",
        parameters=PAYMENT_QUERY_PARAMS,
        responses={200: PaymentListSuccessSerializer, **ERROR_RESPONSES},
    ),
    post=extend_schema(
        tags=["Payments"],
        operation_id="order_payments_create",
        summary="Record order payment",
        description=(
            "Record a cash, KPay, or AYA Pay payment. Partial payments are allowed. "
            "Amounts that exceed the remaining balance return 409."
        ),
        request=PaymentWriteSerializer,
        responses={201: PaymentSuccessSerializer, **ERROR_RESPONSES},
    ),
)
class OrderPaymentListCreateView(APIView):
    serializer_class = PaymentSerializer

    def get_permissions(self):
        if self.request.method == "POST":
            return [CanManageOrders()]
        return [IsStaffOrAdmin()]

    def get(self, request, order_id):
        order = _order_or_404(order_id)
        queryset = list_order_payments(order)
        queryset = PaymentFilter(request.query_params, queryset=queryset).qs
        paginator = StandardPagination()
        page = paginator.paginate_queryset(queryset, request, view=self)
        return paginator.get_paginated_response(PaymentSerializer(page, many=True).data)

    def post(self, request, order_id):
        order = _order_or_404(order_id)
        serializer = PaymentWriteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        payment = create_payment(order, **serializer.validated_data)
        return success_response(PaymentSerializer(payment).data, status=status.HTTP_201_CREATED)
