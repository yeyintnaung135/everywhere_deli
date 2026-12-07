from django.db.models import Q

from apps.payments.models import Payment


def list_payments(*, search=None, order=None, method=None, status=None):
    queryset = Payment.objects.select_related("order", "order__customer")
    if search:
        queryset = queryset.filter(
            Q(reference_number__icontains=search)
            | Q(note__icontains=search)
            | Q(order__order_number__icontains=search)
            | Q(order__customer__name__icontains=search)
        )
    if order:
        queryset = queryset.filter(order_id=order)
    if method:
        queryset = queryset.filter(method=method)
    if status:
        queryset = queryset.filter(status=status)
    return queryset


def list_order_payments(order):
    return Payment.objects.filter(order=order).select_related("order")


def get_payment(payment_id):
    return Payment.objects.select_related("order", "order__customer").filter(pk=payment_id).first()
