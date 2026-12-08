"use client";

import {
  useCallback,
  useEffect,
  useState,
  type FormEvent,
} from "react";
import Link from "next/link";
import Sidebar from "@/components/Sidebar";
import { useAuth } from "@/components/auth/AuthProvider";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { ApiError } from "@/lib/api";
import { listCustomers } from "@/lib/customers";
import { countOrders, createOrder, listOrders, uiStatusToApi } from "@/lib/orders";
import { listProducts } from "@/lib/products";
import type {
  ApiProduct,
  CustomerRow,
  OrderRow,
} from "@/lib/types";
import {
  Search,
  Plus,
  Filter,
  Eye,
  ShoppingCart,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  X,
  Phone,
  CalendarDays,
  User,
  CreditCard,
  Trash2,
} from "lucide-react";

const translations = {
  en: {
    title: "Orders",
    description: "Manage and track all customer orders.",
    dashboard: "Dashboard",
    create: "Create Order",
    total: "Total Orders",
    pending: "Pending Orders",
    revenue: "Total Order Amount",
    all: "All Orders",
    search: "Search orders...",
    allStatus: "All Status",
    orderId: "Order ID",
    customer: "Customer",
    date: "Date",
    amount: "Amount",
    payment: "Payment",
    status: "Status",
    action: "Action",
    found: "orders found",
    noOrders: "No orders found",
    paid: "Paid",
    unpaid: "Unpaid",
    partial: "Partial",
    processing: "Processing",
    shipping: "Shipping",
    completed: "Completed",
    cancelled: "Cancelled",
    pendingLabel: "Pending",
    detail: "Order Details",
    phone: "Phone",
    close: "Close",
    showing: "Showing",
    of: "of",
    previous: "Previous",
    next: "Next",
    perPage: "per page",
    createTitle: "Create Order",
    selectCustomer: "Select customer",
    product: "Product",
    quantity: "Qty",
    addItem: "Add item",
    deliveryFee: "Delivery fee",
    discount: "Discount",
    note: "Note",
    save: "Create Order",
    cancel: "Cancel",
    customerRequired: "Customer is required.",
    itemsRequired: "Add at least one product.",
    creating: "Saving…",
    loading: "Loading…",
    noProducts: "No products available.",
  },
  my: {
    title: "အော်ဒါများ",
    description: "ဖောက်သည်အော်ဒါများကို စီမံခန့်ခွဲရန်",
    dashboard: "ပင်မစာမျက်နှာ",
    create: "အော်ဒါအသစ်",
    total: "အော်ဒါစုစုပေါင်း",
    pending: "စောင့်ဆိုင်းနေသောအော်ဒါ",
    revenue: "အော်ဒါတန်ဖိုးစုစုပေါင်း",
    all: "အော်ဒါအားလုံး",
    search: "အော်ဒါရှာရန်...",
    allStatus: "အခြေအနေအားလုံး",
    orderId: "အော်ဒါနံပါတ်",
    customer: "ဖောက်သည်",
    date: "ရက်စွဲ",
    amount: "ငွေပမာဏ",
    payment: "ငွေပေးချေမှု",
    status: "အခြေအနေ",
    action: "လုပ်ဆောင်ချက်",
    found: "ခု တွေ့ရှိသည်",
    noOrders: "အော်ဒါမတွေ့ပါ",
    paid: "ပေးချေပြီး",
    unpaid: "မပေးချေရသေး",
    partial: "တစ်စိတ်တစ်ပိုင်း",
    processing: "လုပ်ဆောင်နေဆဲ",
    shipping: "ပို့ဆောင်နေဆဲ",
    completed: "ပြီးဆုံး",
    cancelled: "ပယ်ဖျက်",
    pendingLabel: "စောင့်ဆိုင်းဆဲ",
    detail: "အော်ဒါအချက်အလက်",
    phone: "ဖုန်း",
    close: "ပိတ်ရန်",
    showing: "ပြသနေသည်",
    of: "စုစုပေါင်း",
    previous: "နောက်သို့",
    next: "ရှေ့သို့",
    perPage: "ခု / စာမျက်နှာ",
    createTitle: "အော်ဒါအသစ်",
    selectCustomer: "ဖောက်သည်ရွေးရန်",
    product: "ကုန်ပစ္စည်း",
    quantity: "အရေအတွက်",
    addItem: "ပစ္စည်းထည့်ရန်",
    deliveryFee: "ပို့ဆောင်ခ",
    discount: "လျှော့စျေး",
    note: "မှတ်ချက်",
    save: "အော်ဒါဖန်တီးရန်",
    cancel: "ပယ်ဖျက်ရန်",
    customerRequired: "ဖောက်သည်လိုအပ်သည်။",
    itemsRequired: "ကုန်ပစ္စည်းအနည်းဆုံးတစ်ခုထည့်ပါ။",
    creating: "သိမ်းနေသည်…",
    loading: "ဖွင့်နေသည်…",
    noProducts: "ကုန်ပစ္စည်းမရှိပါ။",
  },
};

const statusStyles: Record<string, string> = {
  Pending: "bg-amber-50 text-amber-800",
  Processing: "bg-blue-50 text-blue-800",
  Shipping: "bg-orange-50 text-orange-800",
  Completed: "bg-green-50 text-green-800",
  Cancelled: "bg-red-50 text-red-800",
  Paid: "bg-green-50 text-green-800",
  Unpaid: "bg-red-50 text-red-800",
  Partial: "bg-amber-50 text-amber-800",
};

type DraftItem = {
  key: string;
  productId: string;
  quantity: string;
};

function Badge({ value, label }: { value: string; label: string }) {
  return (
    <span
      className={`inline-flex whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold ${statusStyles[value] ?? "bg-neutral-100 text-neutral-700"}`}
    >
      {label}
    </span>
  );
}

function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    return error.message || "Request failed.";
  }

  if (error instanceof Error) {
    return error.message;
  }

  return "Request failed.";
}

function formatMoney(amount: number) {
  return amount.toLocaleString();
}

function newDraftItem(): DraftItem {
  return {
    key: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    productId: "",
    quantity: "1",
  };
}

export default function OrdersPage() {
  const { language } = useLanguage();
  const { canWrite } = useAuth();
  const t = translations[language];

  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [resultCount, setResultCount] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [pendingCount, setPendingCount] = useState(0);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);
  const [selectedOrder, setSelectedOrder] = useState<OrderRow | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [customerOptions, setCustomerOptions] = useState<CustomerRow[]>([]);
  const [productOptions, setProductOptions] = useState<ApiProduct[]>([]);
  const [createCustomerId, setCreateCustomerId] = useState("");
  const [createItems, setCreateItems] = useState<DraftItem[]>([newDraftItem()]);
  const [createDeliveryFee, setCreateDeliveryFee] = useState("0");
  const [createDiscount, setCreateDiscount] = useState("0");
  const [createNote, setCreateNote] = useState("");
  const [createError, setCreateError] = useState("");
  const [creating, setCreating] = useState(false);
  const [loadingOptions, setLoadingOptions] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (searchInput === search) {
        return;
      }

      setSearch(searchInput);
      setCurrentPage(1);
    }, 300);

    return () => window.clearTimeout(timer);
  }, [searchInput, search]);

  const loadStats = useCallback(async () => {
    const [total, pending] = await Promise.all([
      countOrders(),
      countOrders({ status: "pending" }),
    ]);

    setTotalCount(total);
    setPendingCount(pending);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadSummary() {
      try {
        await loadStats();
      } catch {
        if (!cancelled) {
          // Leave previous summary values.
        }
      }
    }

    void loadSummary();

    return () => {
      cancelled = true;
    };
  }, [loadStats, reloadToken]);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError("");

      try {
        const { orders: rows, meta } = await listOrders({
          page: currentPage,
          pageSize,
          search,
          status: uiStatusToApi(status),
        });

        if (cancelled) {
          return;
        }

        setOrders(rows);
        setResultCount(meta.count);

        const pageCount = Math.max(1, Math.ceil(meta.count / pageSize) || 1);
        if (meta.count > 0 && currentPage > pageCount) {
          setCurrentPage(pageCount);
        }
      } catch (err) {
        if (!cancelled) {
          setError(getErrorMessage(err));
          setOrders([]);
          setResultCount(0);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, [currentPage, pageSize, search, status, reloadToken]);

  const totalPages = Math.max(1, Math.ceil(resultCount / pageSize) || 1);
  const startItem = resultCount === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endItem = Math.min(currentPage * pageSize, resultCount);

  const getPageNumbers = () => {
    const pages: number[] = [];
    const maxVisible = 5;

    let start = Math.max(1, currentPage - 2);
    const end = Math.min(totalPages, start + maxVisible - 1);
    start = Math.max(1, end - maxVisible + 1);

    for (let page = start; page <= end; page++) {
      pages.push(page);
    }

    return pages;
  };

  const statusLabel = (value: string) => {
    const labels: Record<string, string> = {
      Pending: t.pendingLabel,
      Processing: t.processing,
      Shipping: t.shipping,
      Completed: t.completed,
      Cancelled: t.cancelled,
      Paid: t.paid,
      Unpaid: t.unpaid,
      Partial: t.partial,
    };

    return labels[value] ?? value;
  };

  function resetCreateForm() {
    setCreateCustomerId("");
    setCreateItems([newDraftItem()]);
    setCreateDeliveryFee("0");
    setCreateDiscount("0");
    setCreateNote("");
    setCreateError("");
  }

  async function openCreate() {
    resetCreateForm();
    setShowCreate(true);
    setLoadingOptions(true);

    try {
      const [customersResult, productsResult] = await Promise.all([
        listCustomers({ page: 1, pageSize: 100, isActive: true }),
        listProducts({ page: 1, pageSize: 100, isActive: true }),
      ]);

      setCustomerOptions(customersResult.customers);
      setProductOptions(productsResult.products);
    } catch (err) {
      setCreateError(getErrorMessage(err));
    } finally {
      setLoadingOptions(false);
    }
  }

  function closeCreate() {
    if (creating) {
      return;
    }

    setShowCreate(false);
    resetCreateForm();
  }

  async function handleCreate(event: FormEvent) {
    event.preventDefault();

    if (!createCustomerId) {
      setCreateError(t.customerRequired);
      return;
    }

    const items = createItems
      .filter((item) => item.productId && Number(item.quantity) > 0)
      .map((item) => ({
        product: Number(item.productId),
        quantity: String(item.quantity),
      }));

    if (items.length === 0) {
      setCreateError(t.itemsRequired);
      return;
    }

    setCreating(true);
    setCreateError("");

    try {
      await createOrder({
        customer: Number(createCustomerId),
        items,
        delivery_fee: createDeliveryFee || "0",
        discount_amount: createDiscount || "0",
        note: createNote,
      });
      setShowCreate(false);
      resetCreateForm();
      setCurrentPage(1);
      setReloadToken((token) => token + 1);
    } catch (err) {
      setCreateError(getErrorMessage(err));
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="flex min-h-screen w-full bg-[#f8f9fb]">
      <Sidebar />

      <main className="min-h-screen min-w-0 flex-1 bg-[#f8f9fb] p-5 pt-20 md:p-8 md:pt-8">
        <div className="w-full space-y-7">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="mb-2 text-sm font-medium text-neutral-500">
                <Link href="/" className="hover:text-orange-600">
                  {t.dashboard}
                </Link>
                <span className="mx-2">/</span>
                <span className="text-neutral-800">{t.title}</span>
              </div>

              <h1 className="text-2xl font-bold text-neutral-950">{t.title}</h1>

              <p className="mt-1 text-sm text-neutral-600">{t.description}</p>
            </div>

            {canWrite && (
              <button
                type="button"
                onClick={() => void openCreate()}
                className="flex items-center gap-2 rounded-xl bg-orange-500 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-orange-600"
              >
                <Plus size={18} />
                {t.create}
              </button>
            )}
          </div>

          <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-neutral-200 bg-white p-5">
              <p className="text-sm font-medium text-neutral-600">{t.total}</p>
              <p className="mt-3 text-2xl font-bold text-neutral-950">
                {totalCount.toLocaleString()}
              </p>
            </div>

            <div className="rounded-2xl border border-neutral-200 bg-white p-5">
              <p className="text-sm font-medium text-neutral-600">
                {t.pending}
              </p>
              <p className="mt-3 text-2xl font-bold text-neutral-950">
                {pendingCount.toLocaleString()}
              </p>
            </div>

            <div className="rounded-2xl border border-neutral-200 bg-white p-5">
              <p className="text-sm font-medium text-neutral-600">
                {t.revenue}
              </p>
              <p className="mt-3 text-2xl font-bold text-neutral-950">
                —
                <span className="ml-2 text-sm font-semibold text-neutral-600">
                  MMK
                </span>
              </p>
            </div>
          </section>

          <section className="w-full overflow-hidden rounded-2xl border border-neutral-200 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-200 p-5">
              <div>
                <h2 className="font-bold text-neutral-950">{t.all}</h2>
                <p className="mt-1 text-xs font-medium text-neutral-500">
                  {loading ? t.loading : `${resultCount} ${t.found}`}
                </p>
                {error ? (
                  <p className="mt-1 text-xs font-medium text-neutral-600">
                    {error}
                  </p>
                ) : null}
              </div>

              <div className="flex flex-wrap gap-3">
                <div className="flex items-center gap-2 rounded-xl border border-neutral-300 bg-white px-3 py-2.5">
                  <Search size={17} className="shrink-0 text-neutral-500" />

                  <input
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    placeholder={t.search}
                    className="w-36 bg-transparent text-sm text-neutral-900 outline-none placeholder:text-neutral-400 sm:w-48"
                  />
                </div>

                <div className="flex items-center gap-2 rounded-xl border border-neutral-300 bg-white px-3">
                  <Filter size={16} className="text-neutral-500" />

                  <select
                    value={status}
                    onChange={(e) => {
                      setStatus(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="bg-transparent py-2.5 text-sm font-medium text-neutral-800 outline-none"
                  >
                    <option value="All">{t.allStatus}</option>
                    <option value="Pending">{t.pendingLabel}</option>
                    <option value="Processing">{t.processing}</option>
                    <option value="Shipping">{t.shipping}</option>
                    <option value="Completed">{t.completed}</option>
                    <option value="Cancelled">{t.cancelled}</option>
                  </select>

                  <ChevronDown size={14} className="text-neutral-500" />
                </div>
              </div>
            </div>

            <div
              className={`w-full overflow-x-auto ${loading ? "opacity-60" : ""}`}
            >
              <table className="w-full min-w-[850px] text-left text-sm">
                <thead className="bg-neutral-50">
                  <tr className="border-b border-neutral-200">
                    <th className="px-5 py-4 text-xs font-bold uppercase tracking-wide text-neutral-600">
                      {t.orderId}
                    </th>
                    <th className="px-5 py-4 text-xs font-bold uppercase tracking-wide text-neutral-600">
                      {t.customer}
                    </th>
                    <th className="px-5 py-4 text-xs font-bold uppercase tracking-wide text-neutral-600">
                      {t.date}
                    </th>
                    <th className="px-5 py-4 text-xs font-bold uppercase tracking-wide text-neutral-600">
                      {t.amount}
                    </th>
                    <th className="px-5 py-4 text-xs font-bold uppercase tracking-wide text-neutral-600">
                      {t.payment}
                    </th>
                    <th className="px-5 py-4 text-xs font-bold uppercase tracking-wide text-neutral-600">
                      {t.status}
                    </th>
                    <th className="px-5 py-4 text-center text-xs font-bold uppercase tracking-wide text-neutral-600">
                      {t.action}
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-neutral-100">
                  {orders.map((order) => (
                    <tr
                      key={order.id}
                      className="transition-colors hover:bg-orange-50/40"
                    >
                      <td className="whitespace-nowrap px-5 py-5">
                        <span className="font-bold tracking-wide text-neutral-950">
                          {order.id}
                        </span>
                      </td>

                      <td className="px-5 py-5">
                        <p className="font-semibold text-neutral-950">
                          {order.customer}
                        </p>
                        <p className="mt-1 text-xs font-medium text-neutral-500">
                          {order.phone}
                        </p>
                      </td>

                      <td className="whitespace-nowrap px-5 py-5 font-medium text-neutral-700">
                        {order.date}
                      </td>

                      <td className="whitespace-nowrap px-5 py-5">
                        <span className="font-bold tabular-nums text-neutral-950">
                          {formatMoney(order.amount)}
                        </span>
                        <span className="ml-1 text-xs font-semibold text-neutral-600">
                          MMK
                        </span>
                      </td>

                      <td className="px-5 py-5">
                        <Badge
                          value={order.payment}
                          label={statusLabel(order.payment)}
                        />
                      </td>

                      <td className="px-5 py-5">
                        <Badge
                          value={order.status}
                          label={statusLabel(order.status)}
                        />
                      </td>

                      <td className="px-5 py-5 text-center">
                        <button
                          type="button"
                          onClick={() => setSelectedOrder(order)}
                          aria-label={`View ${order.id}`}
                          className="inline-flex rounded-lg p-2 text-neutral-600 transition hover:bg-orange-100 hover:text-orange-700"
                        >
                          <Eye size={18} />
                        </button>
                      </td>
                    </tr>
                  ))}

                  {!loading && orders.length === 0 && (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-5 py-12 text-center text-neutral-600"
                      >
                        <ShoppingCart
                          className="mx-auto mb-3 text-neutral-400"
                          size={28}
                        />
                        {t.noOrders}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex flex-col gap-4 border-t border-neutral-200 bg-white px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-3 text-sm text-neutral-600">
                <span>
                  {t.showing}{" "}
                  <strong className="text-neutral-950">
                    {startItem}-{endItem}
                  </strong>{" "}
                  {t.of}{" "}
                  <strong className="text-neutral-950">{resultCount}</strong>
                </span>

                <select
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setCurrentPage(1);
                  }}
                  className="rounded-lg border border-neutral-300 bg-white px-2 py-1.5 text-sm text-neutral-800 outline-none"
                >
                  <option value={5}>5 {t.perPage}</option>
                  <option value={10}>10 {t.perPage}</option>
                  <option value={20}>20 {t.perPage}</option>
                  <option value={50}>50 {t.perPage}</option>
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  disabled={currentPage === 1 || loading}
                  onClick={() => setCurrentPage((page) => page - 1)}
                  className="flex items-center gap-1 rounded-lg border border-neutral-200 px-3 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronLeft size={16} />
                  <span className="hidden sm:inline">{t.previous}</span>
                </button>

                {getPageNumbers().map((page) => (
                  <button
                    type="button"
                    key={page}
                    onClick={() => setCurrentPage(page)}
                    disabled={loading}
                    className={`h-9 min-w-9 rounded-lg px-3 text-sm font-semibold transition ${
                      currentPage === page
                        ? "bg-orange-500 text-white"
                        : "text-neutral-700 hover:bg-neutral-100"
                    }`}
                  >
                    {page}
                  </button>
                ))}

                <button
                  type="button"
                  disabled={currentPage >= totalPages || loading}
                  onClick={() => setCurrentPage((page) => page + 1)}
                  className="flex items-center gap-1 rounded-lg border border-neutral-200 px-3 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <span className="hidden sm:inline">{t.next}</span>
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          </section>
        </div>
      </main>

      {selectedOrder && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4"
          onClick={() => setSelectedOrder(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-lg font-bold text-neutral-950">{t.detail}</h2>

              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                aria-label="Close"
                className="rounded-lg p-2 text-neutral-500 hover:bg-neutral-100"
              >
                <X size={20} />
              </button>
            </div>

            <div className="mb-5 rounded-xl bg-neutral-50 p-4">
              <p className="text-xs font-medium text-neutral-500">
                {t.orderId}
              </p>
              <p className="mt-1 text-xl font-bold text-neutral-950">
                {selectedOrder.id}
              </p>
            </div>

            <div className="space-y-4 text-sm">
              <div className="flex items-center gap-3">
                <User size={18} className="text-neutral-500" />
                <div>
                  <p className="text-xs text-neutral-500">{t.customer}</p>
                  <p className="font-semibold text-neutral-950">
                    {selectedOrder.customer}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <Phone size={18} className="text-neutral-500" />
                <div>
                  <p className="text-xs text-neutral-500">{t.phone}</p>
                  <p className="font-semibold text-neutral-950">
                    {selectedOrder.phone}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <CalendarDays size={18} className="text-neutral-500" />
                <div>
                  <p className="text-xs text-neutral-500">{t.date}</p>
                  <p className="font-semibold text-neutral-950">
                    {selectedOrder.date}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <CreditCard size={18} className="text-neutral-500" />
                <div>
                  <p className="text-xs text-neutral-500">{t.payment}</p>
                  <Badge
                    value={selectedOrder.payment}
                    label={statusLabel(selectedOrder.payment)}
                  />
                </div>
              </div>

              <div className="border-t border-neutral-100 pt-4">
                <p className="text-xs text-neutral-500">{t.amount}</p>
                <p className="mt-1 text-xl font-bold text-neutral-950">
                  {formatMoney(selectedOrder.amount)} MMK
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setSelectedOrder(null)}
              className="mt-6 w-full rounded-xl bg-neutral-900 px-4 py-3 text-sm font-semibold text-white hover:bg-neutral-800"
            >
              {t.close}
            </button>
          </div>
        </div>
      )}

      {showCreate && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4"
          onClick={closeCreate}
        >
          <div
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-lg font-bold text-neutral-950">
                {t.createTitle}
              </h2>
              <button
                type="button"
                onClick={closeCreate}
                aria-label="Close"
                className="rounded-lg p-2 text-neutral-500 hover:bg-neutral-100"
              >
                <X size={20} />
              </button>
            </div>

            <form className="space-y-4" onSubmit={(e) => void handleCreate(e)}>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-neutral-600">
                  {t.customer}
                </label>
                <select
                  value={createCustomerId}
                  onChange={(e) => setCreateCustomerId(e.target.value)}
                  disabled={loadingOptions || creating}
                  className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2.5 text-sm text-neutral-900 outline-none"
                >
                  <option value="">{t.selectCustomer}</option>
                  {customerOptions.map((customer) => (
                    <option key={customer.id} value={customer.id}>
                      {customer.name} ({customer.phone})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-neutral-600">
                    {t.product}
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      setCreateItems((items) => [...items, newDraftItem()])
                    }
                    disabled={creating || productOptions.length === 0}
                    className="text-xs font-semibold text-orange-600 hover:text-orange-700 disabled:opacity-40"
                  >
                    {t.addItem}
                  </button>
                </div>

                {productOptions.length === 0 && !loadingOptions ? (
                  <p className="text-sm text-neutral-600">{t.noProducts}</p>
                ) : null}

                {createItems.map((item, index) => (
                  <div key={item.key} className="flex gap-2">
                    <select
                      value={item.productId}
                      onChange={(e) => {
                        const value = e.target.value;
                        setCreateItems((items) =>
                          items.map((row, rowIndex) =>
                            rowIndex === index
                              ? { ...row, productId: value }
                              : row,
                          ),
                        );
                      }}
                      disabled={creating || loadingOptions}
                      className="min-w-0 flex-1 rounded-xl border border-neutral-300 bg-white px-3 py-2.5 text-sm text-neutral-900 outline-none"
                    >
                      <option value="">{t.product}</option>
                      {productOptions.map((product) => (
                        <option key={product.id} value={product.id}>
                          {product.name} ({formatMoney(Number(product.price))}{" "}
                          MMK)
                        </option>
                      ))}
                    </select>

                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={item.quantity}
                      onChange={(e) => {
                        const value = e.target.value;
                        setCreateItems((items) =>
                          items.map((row, rowIndex) =>
                            rowIndex === index
                              ? { ...row, quantity: value }
                              : row,
                          ),
                        );
                      }}
                      disabled={creating}
                      aria-label={t.quantity}
                      className="w-20 rounded-xl border border-neutral-300 px-3 py-2.5 text-sm text-neutral-900 outline-none"
                    />

                    <button
                      type="button"
                      onClick={() =>
                        setCreateItems((items) =>
                          items.length === 1
                            ? [newDraftItem()]
                            : items.filter((_, rowIndex) => rowIndex !== index),
                        )
                      }
                      disabled={creating}
                      aria-label="Remove item"
                      className="rounded-xl p-2.5 text-neutral-500 hover:bg-neutral-100"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-neutral-600">
                    {t.deliveryFee}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={createDeliveryFee}
                    onChange={(e) => setCreateDeliveryFee(e.target.value)}
                    disabled={creating}
                    className="w-full rounded-xl border border-neutral-300 px-3 py-2.5 text-sm outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-neutral-600">
                    {t.discount}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={createDiscount}
                    onChange={(e) => setCreateDiscount(e.target.value)}
                    disabled={creating}
                    className="w-full rounded-xl border border-neutral-300 px-3 py-2.5 text-sm outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-neutral-600">
                  {t.note}
                </label>
                <textarea
                  value={createNote}
                  onChange={(e) => setCreateNote(e.target.value)}
                  disabled={creating}
                  rows={2}
                  className="w-full rounded-xl border border-neutral-300 px-3 py-2.5 text-sm outline-none"
                />
              </div>

              {createError ? (
                <p className="text-sm text-neutral-600">{createError}</p>
              ) : null}

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={closeCreate}
                  disabled={creating}
                  className="flex-1 rounded-xl border border-neutral-300 px-4 py-3 text-sm font-semibold text-neutral-800 hover:bg-neutral-50 disabled:opacity-40"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  disabled={creating || loadingOptions}
                  className="flex-1 rounded-xl bg-orange-500 px-4 py-3 text-sm font-semibold text-white hover:bg-orange-600 disabled:opacity-40"
                >
                  {creating ? t.creating : t.save}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
