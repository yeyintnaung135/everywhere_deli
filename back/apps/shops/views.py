from drf_spectacular.utils import OpenApiParameter, extend_schema, extend_schema_view
from rest_framework import status
from rest_framework.exceptions import NotFound
from rest_framework.views import APIView

from apps.common.pagination import StandardPagination
from apps.common.permissions import CanManageCatalog, IsStaffOrAdmin
from apps.common.responses import success_response
from apps.common.schema import ERROR_RESPONSES
from apps.common.validators import get_search_param
from apps.shops.filters import ShopFilter
from apps.shops.selectors import get_shop, list_shops
from apps.shops.serializers import (
    ShopListSuccessSerializer,
    ShopSerializer,
    ShopSuccessSerializer,
    ShopWriteSerializer,
)
from apps.shops.services import create_shop, delete_shop, update_shop

SHOP_QUERY_PARAMS = [
    OpenApiParameter("search", str, description="Search by shop name, phone, or address."),
    OpenApiParameter("is_active", bool, description="Filter by active flag."),
    OpenApiParameter("name", str, description="Filter by name contains."),
    OpenApiParameter("phone", str, description="Filter by phone contains."),
    OpenApiParameter("page", int, description="Page number."),
    OpenApiParameter("page_size", int, description="Page size, max 100."),
]


def _shop_or_404(shop_id):
    shop = get_shop(shop_id)
    if shop is None:
        raise NotFound("Shop not found.")
    return shop


@extend_schema_view(
    get=extend_schema(
        tags=["Shops"],
        operation_id="shops_list",
        summary="List shops",
        description="Search, filter, and paginate partner shops (OS). Delivery Staff can read.",
        parameters=SHOP_QUERY_PARAMS,
        responses={200: ShopListSuccessSerializer, **ERROR_RESPONSES},
    ),
    post=extend_schema(
        tags=["Shops"],
        operation_id="shops_create",
        summary="Create shop",
        description="Admin, Manager, and Staff can create shops.",
        request=ShopWriteSerializer,
        responses={201: ShopSuccessSerializer, **ERROR_RESPONSES},
    ),
)
class ShopListCreateView(APIView):
    serializer_class = ShopSerializer

    def get_permissions(self):
        if self.request.method == "POST":
            return [CanManageCatalog()]
        return [IsStaffOrAdmin()]

    def get(self, request):
        queryset = list_shops(
            search=get_search_param(request.query_params),
            is_active=request.query_params.get("is_active"),
        )
        queryset = ShopFilter(request.query_params, queryset=queryset).qs
        paginator = StandardPagination()
        page = paginator.paginate_queryset(queryset, request, view=self)
        return paginator.get_paginated_response(ShopSerializer(page, many=True).data)

    def post(self, request):
        serializer = ShopWriteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        shop = create_shop(**serializer.validated_data)
        return success_response(ShopSerializer(shop).data, status=status.HTTP_201_CREATED)


@extend_schema_view(
    get=extend_schema(
        tags=["Shops"],
        operation_id="shops_retrieve",
        summary="Retrieve shop",
        responses={200: ShopSuccessSerializer, **ERROR_RESPONSES},
    ),
    patch=extend_schema(
        tags=["Shops"],
        operation_id="shops_partial_update",
        summary="Update shop",
        description="Admin, Manager, and Staff can update shops, including deactivation.",
        request=ShopWriteSerializer,
        responses={200: ShopSuccessSerializer, **ERROR_RESPONSES},
    ),
    delete=extend_schema(
        tags=["Shops"],
        operation_id="shops_destroy",
        summary="Delete shop",
        description=(
            "Deletes a shop. Returns 409 when delivery jobs still reference the shop. "
            "Prefer is_active=false."
        ),
        responses={200: ShopSuccessSerializer, **ERROR_RESPONSES},
    ),
)
class ShopDetailView(APIView):
    serializer_class = ShopSerializer

    def get_permissions(self):
        if self.request.method in {"PATCH", "DELETE"}:
            return [CanManageCatalog()]
        return [IsStaffOrAdmin()]

    def get(self, request, shop_id):
        shop = _shop_or_404(shop_id)
        return success_response(ShopSerializer(shop).data)

    def patch(self, request, shop_id):
        shop = _shop_or_404(shop_id)
        serializer = ShopWriteSerializer(shop, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        shop = update_shop(shop, **serializer.validated_data)
        return success_response(ShopSerializer(shop).data)

    def delete(self, request, shop_id):
        shop = _shop_or_404(shop_id)
        payload = ShopSerializer(shop).data
        delete_shop(shop)
        return success_response(payload)
