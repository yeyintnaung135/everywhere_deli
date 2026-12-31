from io import BytesIO

from openpyxl import Workbook
from rest_framework.renderers import BaseRenderer

EXPORT_HEADERS = (
    "Order number",
    "Shop",
    "Receiver",
    "Phone",
    "Phone2",
    "Address",
    "City",
    "Township",
    "Pickup date",
    "Delivery date",
    "Original amount",
    "Delivery fee",
    "Collect amount",
    "Payment type",
    "Channel",
    "Payment status",
    "Status",
    "Created at",
    "Note",
)

XLSX_CONTENT_TYPE = (
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
)


class XlsxRenderer(BaseRenderer):
    """Lets DRF accept spreadsheet Accept headers for file downloads."""

    media_type = XLSX_CONTENT_TYPE
    format = "xlsx"
    charset = None
    render_style = "binary"

    def render(self, data, accepted_media_type=None, renderer_context=None):
        if data is None:
            return b""
        if isinstance(data, (bytes, bytearray, memoryview)):
            return bytes(data)
        return data


def _cell(value):
    if value is None:
        return ""
    return value


def _date_cell(value):
    if value is None:
        return ""
    return value.isoformat()


def _datetime_cell(value):
    if value is None:
        return ""
    return value.isoformat(sep=" ", timespec="seconds")


def order_export_row(order):
    shop_name = order.shop.name if order.shop_id else ""
    customer = order.customer
    return (
        order.order_number,
        shop_name,
        customer.name if customer else "",
        customer.phone if customer else "",
        (customer.phone2 or "") if customer else "",
        (customer.address or "") if customer else "",
        (customer.city or "") if customer else "",
        (customer.township or "") if customer else "",
        _date_cell(order.pickup_date),
        _date_cell(order.delivery_date),
        order.original_amount,
        order.delivery_fee,
        order.total_amount,
        order.payment_type,
        order.fulfillment_channel,
        getattr(order, "payment_status", ""),
        order.status,
        _datetime_cell(order.created_at),
        _cell(order.note),
    )


def build_orders_workbook(orders):
    workbook = Workbook(write_only=True)
    sheet = workbook.create_sheet(title="Orders")
    sheet.append(list(EXPORT_HEADERS))
    for order in orders:
        sheet.append(list(order_export_row(order)))
    return workbook


def orders_workbook_bytes(orders) -> bytes:
    workbook = build_orders_workbook(orders)
    buffer = BytesIO()
    workbook.save(buffer)
    return buffer.getvalue()


def export_filename(*, created_from=None, created_to=None, today=None) -> str:
    start = created_from.isoformat().replace("-", "") if created_from else None
    end = created_to.isoformat().replace("-", "") if created_to else None

    if start and end:
        return f"orders-{start}-{end}.xlsx"
    if start:
        return f"orders-{start}.xlsx"
    if end:
        return f"orders-{end}.xlsx"

    if today is None:
        from django.utils import timezone

        today = timezone.localdate()

    return f"orders-{today.isoformat().replace('-', '')}.xlsx"
