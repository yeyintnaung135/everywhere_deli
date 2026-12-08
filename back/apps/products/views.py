from drf_spectacular.utils import OpenApiParameter, extend_schema, extend_schema_view
from rest_framework import status
from rest_framework.exceptions import NotFound
from rest_framework.views import APIView

from apps.common.pagination import StandardPagination
from apps.common.permissions import CanManageCatalog, IsStaffOrAdmin
from apps.common.responses import success_response
from apps.common.schema import ERROR_RESPONSES
from apps.common.validators import get_search_param
from apps.products.filters import ProductFilter
from apps.products.selectors import get_product, list_products
from apps.products.serializers import (
    ProductListSuccessSerializer,
    ProductSerializer,
    ProductSuccessSerializer,
    ProductWriteSerializer,
)
from apps.products.services import create_product, delete_product, update_product

PRODUCT_QUERY_PARAMS = [
    OpenApiParameter("search", str, description="Search by product name, SKU, or description."),
    OpenApiParameter("is_active", bool, description="Filter by active flag."),
    OpenApiParameter("name", str, description="Filter by name contains."),
    OpenApiParameter("sku", str, description="Filter by SKU contains."),
    OpenApiParameter("page", int, description="Page number."),
    OpenApiParameter("page_size", int, description="Page size, max 100."),
]


def _product_or_404(product_id):
    product = get_product(product_id)
    if product is None:
        raise NotFound("Product not found.")
    return product


@extend_schema_view(
    get=extend_schema(
        tags=["Products"],
        operation_id="products_list",
        summary="List products",
        description="Search, filter, and paginate products. Delivery Staff can read the catalog.",
        parameters=PRODUCT_QUERY_PARAMS,
        responses={200: ProductListSuccessSerializer, **ERROR_RESPONSES},
    ),
    post=extend_schema(
        tags=["Products"],
        operation_id="products_create",
        summary="Create product",
        description="Admin, Manager, and Staff can create products. SKU must be unique and price must be greater than zero.",
        request=ProductWriteSerializer,
        responses={201: ProductSuccessSerializer, **ERROR_RESPONSES},
    ),
)
class ProductListCreateView(APIView):
    serializer_class = ProductSerializer

    def get_permissions(self):
        if self.request.method == "POST":
            return [CanManageCatalog()]
        return [IsStaffOrAdmin()]

    def get(self, request):
        queryset = list_products(
            search=get_search_param(request.query_params),
            is_active=request.query_params.get("is_active"),
        )
        queryset = ProductFilter(request.query_params, queryset=queryset).qs
        paginator = StandardPagination()
        page = paginator.paginate_queryset(queryset, request, view=self)
        return paginator.get_paginated_response(ProductSerializer(page, many=True).data)

    def post(self, request):
        serializer = ProductWriteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        product = create_product(**serializer.validated_data)
        return success_response(ProductSerializer(product).data, status=status.HTTP_201_CREATED)


@extend_schema_view(
    get=extend_schema(
        tags=["Products"],
        operation_id="products_retrieve",
        summary="Retrieve product",
        responses={200: ProductSuccessSerializer, **ERROR_RESPONSES},
    ),
    patch=extend_schema(
        tags=["Products"],
        operation_id="products_partial_update",
        summary="Update product",
        description="Admin, Manager, and Staff can update products, including deactivation.",
        request=ProductWriteSerializer,
        responses={200: ProductSuccessSerializer, **ERROR_RESPONSES},
    ),
    delete=extend_schema(
        tags=["Products"],
        operation_id="products_destroy",
        summary="Delete product",
        description="Deletes a product. Returns 409 when order items still reference the product. Prefer is_active=false.",
        responses={200: ProductSuccessSerializer, **ERROR_RESPONSES},
    ),
)
class ProductDetailView(APIView):
    serializer_class = ProductSerializer

    def get_permissions(self):
        if self.request.method in {"PATCH", "DELETE"}:
            return [CanManageCatalog()]
        return [IsStaffOrAdmin()]

    def get(self, request, product_id):
        product = _product_or_404(product_id)
        return success_response(ProductSerializer(product).data)

    def patch(self, request, product_id):
        product = _product_or_404(product_id)
        serializer = ProductWriteSerializer(product, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        product = update_product(product, **serializer.validated_data)
        return success_response(ProductSerializer(product).data)

    def delete(self, request, product_id):
        product = _product_or_404(product_id)
        payload = ProductSerializer(product).data
        delete_product(product)
        return success_response(payload)
