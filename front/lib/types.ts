export type UserRole = "admin" | "manager" | "staff" | "delivery_staff";

export type ApiUser = {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  is_active: boolean;
  is_staff: boolean;
  is_superuser: boolean;
  role: UserRole;
};

export type TokenPair = {
  access: string;
  refresh: string;
};

export type ApiListMeta = {
  count: number;
  page: number;
  page_size: number;
};

export const DEFAULT_LOCATION = "Yangon";

export type ApiCustomer = {
  id: number;
  name: string;
  phone: string;
  phone2?: string;
  address: string;
  city?: string;
  township?: string;
  note: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type ApiShop = {
  id: number;
  name: string;
  phone: string;
  address: string;
  note: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type ApiProduct = {
  id: number;
  name: string;
  sku: string;
  description: string;
  price: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type ApiOrderStatus =
  | "pending"
  | "confirmed"
  | "processing"
  | "shipping"
  | "completed"
  | "cancelled";

export type ApiPaymentStatus = "unpaid" | "partial" | "paid";

export type ApiPaymentMethod = "cash" | "kpay" | "aya_pay";

export type ApiPaymentRecordStatus =
  | "pending"
  | "completed"
  | "failed"
  | "refunded";

export type ApiPayment = {
  id: number;
  order: number;
  order_number: string;
  amount: string;
  method: ApiPaymentMethod;
  status: ApiPaymentRecordStatus;
  reference_number: string;
  note: string;
  paid_at: string | null;
  created_at: string;
};

export type ApiOrderCustomer = {
  id: number;
  name: string;
  phone: string;
  phone2?: string;
  address?: string;
  city?: string;
  township?: string;
  is_active: boolean;
};

export type ApiOrderShop = {
  id: number;
  name: string;
  phone: string;
  is_active: boolean;
};

export type ApiOrderItem = {
  id: number;
  product: number;
  product_name: string;
  quantity: string;
  unit_price: string;
  subtotal: string;
};

export type ApiOrderPaymentType =
  | "cash_paid"
  | "deli_chgs_only"
  | "package_only";

export type ApiFulfillmentChannel =
  | "delivery"
  | "royal"
  | "freelance"
  | "gate"
  | "not_delivery"
  | "return";

export type ApiOrder = {
  id: number;
  order_number: string;
  shop: ApiOrderShop | null;
  customer: ApiOrderCustomer;
  pickup_date: string | null;
  delivery_date: string | null;
  status: ApiOrderStatus;
  payment_type: ApiOrderPaymentType;
  fulfillment_channel: ApiFulfillmentChannel;
  items: ApiOrderItem[];
  original_amount: string;
  subtotal: string;
  discount_amount: string;
  delivery_fee: string;
  total_amount: string;
  total_paid: string;
  remaining_balance: string;
  payment_status: ApiPaymentStatus;
  cash_paid_at?: string | null;
  cash_paid_amount?: string;
  royal_amount?: string;
  royal_receive_date?: string | null;
  royal_payment_status?: string;
  royal_receive_amount?: string;
  note: string;
  parcel_photo?: string | null;
  created_at: string;
  updated_at: string;
  payments?: ApiPayment[];
};

export type CustomerStatus = "Active" | "Inactive";

export type CustomerRow = {
  id: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  township: string;
  totalOrders: number | null;
  totalSpent: number | null;
  status: CustomerStatus;
  joinedDate: string;
};

export type OrderPayment = "Paid" | "Unpaid" | "Partial";

export type OrderStatusLabel =
  | "Pending"
  | "Confirmed"
  | "Processing"
  | "Shipping"
  | "Completed"
  | "Cancelled";

export type OrderRow = {
  id: string;
  dbId: number;
  shop: string;
  shopIsActive: boolean;
  customer: string;
  phone: string;
  phone2: string;
  address: string;
  city: string;
  township: string;
  pickupDate: string;
  deliveryDate: string;
  date: string;
  originalAmount: number;
  deliveryFee: number;
  amount: number;
  totalPaid: number;
  remainingBalance: number;
  paymentType: ApiOrderPaymentType;
  channel: ApiFulfillmentChannel;
  payment: OrderPayment;
  status: OrderStatusLabel;
  apiStatus: ApiOrderStatus;
  note: string;
  parcelPhoto: string | null;
  cashPaidAt: string;
  cashPaidAmount: number;
  royalAmount: number;
  royalReceiveDate: string;
  royalPaymentStatus: string;
  royalReceiveAmount: number;
};

function formatDisplayDate(iso: string): string {
  const date = new Date(iso);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  });
}

function titleCase(value: string): string {
  if (!value) {
    return value;
  }

  return value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
}

export function mapCustomer(customer: ApiCustomer): CustomerRow {
  const note = customer.note?.trim();

  return {
    id: String(customer.id),
    name: customer.name,
    phone: customer.phone,
    email: note || "—",
    address: customer.address || "—",
    city: customer.city?.trim() || DEFAULT_LOCATION,
    township: customer.township?.trim() || DEFAULT_LOCATION,
    totalOrders: null,
    totalSpent: null,
    status: customer.is_active ? "Active" : "Inactive",
    joinedDate: formatDisplayDate(customer.created_at),
  };
}

export function mapOrderStatus(status: ApiOrderStatus): OrderStatusLabel {
  return titleCase(status) as OrderStatusLabel;
}

export function mapPaymentStatus(status: ApiPaymentStatus): OrderPayment {
  return titleCase(status) as OrderPayment;
}

export function formatReceiverLocation(
  address: string,
  township: string,
  city: string,
): string {
  const parts: string[] = [];
  const seen = new Set<string>();

  const add = (value: string) => {
    const trimmed = value?.trim();
    if (!trimmed || trimmed === "—") {
      return;
    }
    const key = trimmed.toLowerCase();
    if (seen.has(key)) {
      return;
    }
    seen.add(key);
    parts.push(trimmed);
  };

  for (const segment of (address || "").split(",")) {
    add(segment);
  }
  add(township);
  add(city);

  return parts.length > 0 ? parts.join(", ") : "—";
}

export function mapOrder(order: ApiOrder): OrderRow {
  return {
    id: order.order_number,
    dbId: order.id,
    shop: order.shop?.name ?? "—",
    shopIsActive: order.shop?.is_active ?? true,
    customer: order.customer?.name ?? "—",
    phone: order.customer?.phone ?? "—",
    phone2: order.customer?.phone2?.trim() || "—",
    address: order.customer?.address?.trim() || "—",
    city: order.customer?.city?.trim() || "—",
    township: order.customer?.township?.trim() || "—",
    pickupDate: order.pickup_date
      ? formatDisplayDate(`${order.pickup_date}T00:00:00`)
      : "—",
    deliveryDate: order.delivery_date
      ? formatDisplayDate(`${order.delivery_date}T00:00:00`)
      : "—",
    date: formatDisplayDate(order.created_at),
    originalAmount: Number(order.original_amount) || 0,
    deliveryFee: Number(order.delivery_fee) || 0,
    amount: Number(order.total_amount) || 0,
    totalPaid: Number(order.total_paid) || 0,
    remainingBalance: Number(order.remaining_balance) || 0,
    paymentType: order.payment_type ?? "cash_paid",
    channel: order.fulfillment_channel ?? "delivery",
    payment: mapPaymentStatus(order.payment_status),
    status: mapOrderStatus(order.status),
    apiStatus: order.status,
    note: order.note?.trim() || "",
    parcelPhoto: order.parcel_photo?.trim() || null,
    cashPaidAt: order.cash_paid_at
      ? formatDisplayDate(`${order.cash_paid_at}T00:00:00`)
      : "—",
    cashPaidAmount: Number(order.cash_paid_amount) || 0,
    royalAmount: Number(order.royal_amount) || 0,
    royalReceiveDate: order.royal_receive_date
      ? formatDisplayDate(`${order.royal_receive_date}T00:00:00`)
      : "—",
    royalPaymentStatus: order.royal_payment_status?.trim() || "",
    royalReceiveAmount: Number(order.royal_receive_amount) || 0,
  };
}

export function displayName(user: ApiUser): string {
  const full = `${user.first_name} ${user.last_name}`.trim();
  return full || user.username;
}

export function displayInitials(user: ApiUser): string {
  const first = user.first_name?.trim();
  const last = user.last_name?.trim();

  if (first && last) {
    return `${first[0]}${last[0]}`.toUpperCase();
  }

  if (first) {
    return first.slice(0, 2).toUpperCase();
  }

  return user.username.slice(0, 2).toUpperCase();
}
