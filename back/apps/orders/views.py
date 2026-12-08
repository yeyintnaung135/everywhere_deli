from drf_spectacular.utils import OpenApiParameter, extend_schema, extend_schema_view
from rest_framework import status
from rest_framework.exceptions import NotFound
from rest_framework.views import APIView

from apps.common.pagination import StandardPagination
from apps.common.permissions import CanManageOrders, IsStaffOrAdmin
from apps.common.responses import success_response
from apps.common.schema import ERROR_RESPONSES
from apps.common.validators import get_search_param
from apps.orders.filters import OrderFilter
from apps.orders.models import FulfillmentChannel, OrderPaymentType, OrderStatus
from apps.orders.selectors import get_order, list_orders
from apps.orders.serializers import (
    OrderCreateSerializer,
    OrderDetailSerializer,
    OrderListSuccessSerializer,
    OrderSerializer,
    OrderStatusSerializer,
    OrderSuccessSerializer,
    OrderUpdateSerializer,
)
from apps.orders.services import cancel_order, change_order_status, create_order, update_order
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
    OpenApiParameter("page", int, description="Page number."),
    OpenApiParameter("page_size", int, description="Page size, max 100."),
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
class OrderListCreateView(APIView):
    serializer_class = OrderSerializer

    def get_permissions(self):
        if self.request.method == "POST":
            return [CanManageOrders()]
        return [IsStaffOrAdmin()]

    def get(self, request):
        queryset = list_orders(
            search=get_search_param(request.query_params),
            status=request.query_params.get("status"),
            payment_status=request.query_params.get("payment_status"),
            customer=request.query_params.get("customer"),
            shop=request.query_params.get("shop"),
            payment_type=request.query_params.get("payment_type"),
            fulfillment_channel=request.query_params.get("fulfillment_channel"),
        )
        queryset = OrderFilter(request.query_params, queryset=queryset).qs
        paginator = StandardPagination()
        page = paginator.paginate_queryset(queryset, request, view=self)
        return paginator.get_paginated_response(OrderSerializer(page, many=True).data)

    def post(self, request):
        serializer = OrderCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        order = create_order(**serializer.validated_data)
        return success_response(OrderDetailSerializer(order).data, status=status.HTTP_201_CREATED)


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
            "Admin, Manager, and Staff can update delivery jobs. Charge and channel edits "
            "are allowed only before shipping. Status changes must follow the workflow."
        ),
        request=OrderUpdateSerializer,
        responses={200: OrderSuccessSerializer, **ERROR_RESPONSES},
    ),
)
class OrderDetailView(APIView):
    serializer_class = OrderDetailSerializer

    def get_permissions(self):
        if self.request.method == "PATCH":
            return [CanManageOrders()]
        return [IsStaffOrAdmin()]

    def get(self, request, order_id):
        order = _order_or_404(order_id)
        return success_response(OrderDetailSerializer(order).data)

    def patch(self, request, order_id):
        order = _order_or_404(order_id)
        serializer = OrderUpdateSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        order = update_order(order, **serializer.validated_data)
        return success_response(OrderDetailSerializer(order).data)


@extend_schema_view(
    post=extend_schema(
        tags=["Orders"],
        operation_id="orders_change_status",
        summary="Change order status",
        description="Move an order through pending, confirmed, processing, shipping, and completed.",
        request=OrderStatusSerializer,
        responses={200: OrderSuccessSerializer, **ERROR_RESPONSES},
    ),
)
class OrderStatusView(APIView):
    permission_classes = [CanManageOrders]
    serializer_class = OrderStatusSerializer

    def post(self, request, order_id):
        order = _order_or_404(order_id)
        serializer = OrderStatusSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        order = change_order_status(order, serializer.validated_data["status"])
        return success_response(OrderDetailSerializer(order).data)


@extend_schema_view(
    post=extend_schema(
        tags=["Orders"],
        operation_id="orders_cancel",
        summary="Cancel order",
        description="Cancel from pending, confirmed, or processing. Shipping and completed orders cannot be cancelled.",
        request=None,
        responses={200: OrderSuccessSerializer, **ERROR_RESPONSES},
    ),
)
class OrderCancelView(APIView):
    permission_classes = [CanManageOrders]
    serializer_class = OrderDetailSerializer

    def post(self, request, order_id):
        order = _order_or_404(order_id)
        order = cancel_order(order)
        return success_response(OrderDetailSerializer(order).data)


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
