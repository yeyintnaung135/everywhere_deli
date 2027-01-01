import ExcelJS from 'exceljs';
import { serializeDateOnly } from '../common/dates.js';
import { moneyString } from '../common/money.js';

export const XLSX_CONTENT_TYPE =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

const EXPORT_HEADERS = [
  'Order number',
  'Shop',
  'Receiver',
  'Phone',
  'Phone2',
  'Address',
  'City',
  'Township',
  'Pickup date',
  'Delivery date',
  'Original amount',
  'Delivery fee',
  'Collect amount',
  'Payment type',
  'Channel',
  'Payment status',
  'Status',
  'Created at',
  'Note',
];

export type ExportOrderRow = {
  orderNumber: string;
  shopName: string;
  customerName: string;
  customerPhone: string;
  customerPhone2: string;
  customerAddress: string;
  customerCity: string;
  customerTownship: string;
  pickupDate: Date | null;
  deliveryDate: Date | null;
  originalAmount: unknown;
  deliveryFee: unknown;
  totalAmount: unknown;
  paymentType: string;
  fulfillmentChannel: string;
  paymentStatus: string;
  status: string;
  createdAt: Date;
  note: string;
};

export async function ordersWorkbookBytes(
  orders: ExportOrderRow[],
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Orders');
  sheet.addRow(EXPORT_HEADERS);
  for (const order of orders) {
    sheet.addRow([
      order.orderNumber,
      order.shopName,
      order.customerName,
      order.customerPhone,
      order.customerPhone2,
      order.customerAddress,
      order.customerCity,
      order.customerTownship,
      serializeDateOnly(order.pickupDate) ?? '',
      serializeDateOnly(order.deliveryDate) ?? '',
      moneyString(order.originalAmount),
      moneyString(order.deliveryFee),
      moneyString(order.totalAmount),
      order.paymentType,
      order.fulfillmentChannel,
      order.paymentStatus,
      order.status,
      formatExportDateTime(order.createdAt),
      order.note ?? '',
    ]);
  }
  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

export function exportFilename(options: {
  createdFrom?: Date | null;
  createdTo?: Date | null;
  today?: Date;
}): string {
  const start = options.createdFrom
    ? options.createdFrom.toISOString().slice(0, 10).replaceAll('-', '')
    : null;
  const end = options.createdTo
    ? options.createdTo.toISOString().slice(0, 10).replaceAll('-', '')
    : null;
  if (start && end) {
    return `orders-${start}-${end}.xlsx`;
  }
  if (start) {
    return `orders-${start}.xlsx`;
  }
  if (end) {
    return `orders-${end}.xlsx`;
  }
  const today = options.today ?? new Date();
  return `orders-${today.toISOString().slice(0, 10).replaceAll('-', '')}.xlsx`;
}

function formatExportDateTime(value: Date): string {
  return value.toISOString().replace('T', ' ').slice(0, 19);
}
