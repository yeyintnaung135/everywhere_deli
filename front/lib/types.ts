export type UserRole = "admin" | "manager" | "staff" | "delivery_staff";

export type ApiUser = {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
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

export type ApiCustomer = {
  id: number;
  name: string;
  phone: string;
  phone2?: string;
  address: string;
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

export type ApiOrderCustomer = {
  id: number;
  name: string;
  phone: string;
  phone2?: string;
  address?: string;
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
  note: string;
  created_at: string;
  updated_at: string;
};

export type CustomerStatus = "Active" | "Inactive";

export type CustomerRow = {
  id: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  totalOrders: number | null;
  totalSpent: number | null;
  status: CustomerStatus;
  joinedDate: string;
};

export type OrderPayment = "Paid" | "Unpaid" | "Partial";

export type OrderStatusLabel =
  | "Pending"
  | "Processing"
  | "Shipping"
  | "Completed"
  | "Cancelled";

export type OrderRow = {
  id: string;
  dbId: number;
  shop: string;
  customer: string;
  phone: string;
  phone2: string;
  address: string;
  pickupDate: string;
  date: string;
  originalAmount: number;
  deliveryFee: number;
  amount: number;
  paymentType: ApiOrderPaymentType;
  channel: ApiFulfillmentChannel;
  payment: OrderPayment;
  status: OrderStatusLabel;
  note: string;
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
    totalOrders: null,
    totalSpent: null,
    status: customer.is_active ? "Active" : "Inactive",
    joinedDate: formatDisplayDate(customer.created_at),
  };
}

export function mapOrderStatus(status: ApiOrderStatus): OrderStatusLabel {
  if (status === "confirmed") {
    return "Processing";
  }

  const label = titleCase(status) as OrderStatusLabel;
  return label;
}

export function mapPaymentStatus(status: ApiPaymentStatus): OrderPayment {
  return titleCase(status) as OrderPayment;
}

export function mapOrder(order: ApiOrder): OrderRow {
  return {
    id: order.order_number,
    dbId: order.id,
    shop: order.shop?.name ?? "—",
    customer: order.customer?.name ?? "—",
    phone: order.customer?.phone ?? "—",
    phone2: order.customer?.phone2?.trim() || "—",
    address: order.customer?.address?.trim() || "—",
    pickupDate: order.pickup_date
      ? formatDisplayDate(`${order.pickup_date}T00:00:00`)
      : "—",
    date: formatDisplayDate(order.created_at),
    originalAmount: Number(order.original_amount) || 0,
    deliveryFee: Number(order.delivery_fee) || 0,
    amount: Number(order.total_amount) || 0,
    paymentType: order.payment_type ?? "cash_paid",
    channel: order.fulfillment_channel ?? "delivery",
    payment: mapPaymentStatus(order.payment_status),
    status: mapOrderStatus(order.status),
    note: order.note?.trim() || "",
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
