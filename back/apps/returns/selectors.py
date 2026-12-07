from django.db.models import Prefetch, Q

from apps.returns.models import Refund, ReturnItem, ReturnRequest


def annotated_returns():
    return (
        ReturnRequest.objects.select_related("order", "order__customer")
        .prefetch_related(
            Prefetch(
                "items",
                queryset=ReturnItem.objects.select_related(
                    "order_item",
                    "order_item__product",
                ),
            ),
            Prefetch("refunds", queryset=Refund.objects.all()),
        )
        .order_by("-created_at")
    )


def list_returns(*, search=None, status=None, order=None):
    queryset = annotated_returns()
    if search:
        queryset = queryset.filter(
            Q(reason__icontains=search)
            | Q(order__order_number__icontains=search)
            | Q(order__customer__name__icontains=search)
            | Q(order__customer__phone__icontains=search)
        )
    if status:
        queryset = queryset.filter(status=status)
    if order:
        queryset = queryset.filter(order_id=order)
    return queryset


def get_return_request(return_id):
    return annotated_returns().filter(pk=return_id).first()


def list_refunds_for(return_request):
    return Refund.objects.filter(return_request=return_request).select_related(
        "return_request",
        "return_request__order",
    )


def list_refunds(*, search=None, return_request=None, method=None, status=None):
    queryset = Refund.objects.select_related(
        "return_request",
        "return_request__order",
        "return_request__order__customer",
    )
    if search:
        queryset = queryset.filter(
            Q(reference_number__icontains=search)
            | Q(note__icontains=search)
            | Q(return_request__order__order_number__icontains=search)
            | Q(return_request__order__customer__name__icontains=search)
        )
    if return_request:
        queryset = queryset.filter(return_request_id=return_request)
    if method:
        queryset = queryset.filter(method=method)
    if status:
        queryset = queryset.filter(status=status)
    return queryset


def get_refund(refund_id):
    return (
        Refund.objects.select_related(
            "return_request",
            "return_request__order",
            "return_request__order__customer",
        )
        .filter(pk=refund_id)
        .first()
    )
