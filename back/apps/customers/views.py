from drf_spectacular.utils import OpenApiParameter, extend_schema, extend_schema_view
from rest_framework import status
from rest_framework.exceptions import NotFound
from rest_framework.views import APIView

from apps.common.pagination import StandardPagination
from apps.common.permissions import CanManageCatalog, IsStaffOrAdmin
from apps.common.responses import success_response
from apps.common.schema import ERROR_RESPONSES
from apps.common.validators import get_search_param
from apps.customers.filters import CustomerFilter
from apps.customers.selectors import get_customer, list_customers
from apps.customers.serializers import (
    CustomerListSuccessSerializer,
    CustomerSerializer,
    CustomerSuccessSerializer,
    CustomerWriteSerializer,
)
from apps.customers.services import create_customer, delete_customer, update_customer

CUSTOMER_QUERY_PARAMS = [
    OpenApiParameter("search", str, description="Search by customer name or phone."),
    OpenApiParameter("is_active", bool, description="Filter by active flag."),
    OpenApiParameter("name", str, description="Filter by name contains."),
    OpenApiParameter("phone", str, description="Filter by phone contains."),
    OpenApiParameter("page", int, description="Page number."),
    OpenApiParameter("page_size", int, description="Page size, max 100."),
]


def _customer_or_404(customer_id):
    customer = get_customer(customer_id)
    if customer is None:
        raise NotFound("Customer not found.")
    return customer


@extend_schema_view(
    get=extend_schema(
        tags=["Customers"],
        operation_id="customers_list",
        summary="List customers",
        description="Search, filter, and paginate customers. Delivery Staff can read the catalog.",
        parameters=CUSTOMER_QUERY_PARAMS,
        responses={200: CustomerListSuccessSerializer, **ERROR_RESPONSES},
    ),
    post=extend_schema(
        tags=["Customers"],
        operation_id="customers_create",
        summary="Create customer",
        description="Admin, Manager, and Staff can create customers.",
        request=CustomerWriteSerializer,
        responses={201: CustomerSuccessSerializer, **ERROR_RESPONSES},
    ),
)
class CustomerListCreateView(APIView):
    serializer_class = CustomerSerializer

    def get_permissions(self):
        if self.request.method == "POST":
            return [CanManageCatalog()]
        return [IsStaffOrAdmin()]

    def get(self, request):
        queryset = list_customers(
            search=get_search_param(request.query_params),
            is_active=request.query_params.get("is_active"),
        )
        queryset = CustomerFilter(request.query_params, queryset=queryset).qs
        paginator = StandardPagination()
        page = paginator.paginate_queryset(queryset, request, view=self)
        return paginator.get_paginated_response(CustomerSerializer(page, many=True).data)

    def post(self, request):
        serializer = CustomerWriteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        customer = create_customer(**serializer.validated_data)
        return success_response(CustomerSerializer(customer).data, status=status.HTTP_201_CREATED)


@extend_schema_view(
    get=extend_schema(
        tags=["Customers"],
        operation_id="customers_retrieve",
        summary="Retrieve customer",
        responses={200: CustomerSuccessSerializer, **ERROR_RESPONSES},
    ),
    patch=extend_schema(
        tags=["Customers"],
        operation_id="customers_partial_update",
        summary="Update customer",
        description="Admin, Manager, and Staff can update customers, including deactivation.",
        request=CustomerWriteSerializer,
        responses={200: CustomerSuccessSerializer, **ERROR_RESPONSES},
    ),
    delete=extend_schema(
        tags=["Customers"],
        operation_id="customers_destroy",
        summary="Delete customer",
        description="Deletes a customer. Returns 409 when orders still reference the customer. Prefer is_active=false.",
        responses={200: CustomerSuccessSerializer, **ERROR_RESPONSES},
    ),
)
class CustomerDetailView(APIView):
    serializer_class = CustomerSerializer

    def get_permissions(self):
        if self.request.method in {"PATCH", "DELETE"}:
            return [CanManageCatalog()]
        return [IsStaffOrAdmin()]

    def get(self, request, customer_id):
        customer = _customer_or_404(customer_id)
        return success_response(CustomerSerializer(customer).data)

    def patch(self, request, customer_id):
        customer = _customer_or_404(customer_id)
        serializer = CustomerWriteSerializer(customer, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        customer = update_customer(customer, **serializer.validated_data)
        return success_response(CustomerSerializer(customer).data)

    def delete(self, request, customer_id):
        customer = _customer_or_404(customer_id)
        payload = CustomerSerializer(customer).data
        delete_customer(customer)
        return success_response(payload)
