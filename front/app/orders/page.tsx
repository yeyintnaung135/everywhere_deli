"use client";

import {
  useCallback,
  useEffect,
  useMemo,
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
import { listShops } from "@/lib/shops";
import type {
  ApiFulfillmentChannel,
  ApiOrderPaymentType,
  ApiShop,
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
  Store,
  MapPin,
  Truck,
} from "lucide-react";

const translations = {
  en: {
    title: "Orders",
    description: "Manage delivery jobs from shops to receivers.",
    dashboard: "Dashboard",
    create: "Create Job",
    total: "Total Jobs",
    pending: "Pending Jobs",
    revenue: "Total Collect Amount",
    all: "All Jobs",
    search: "Search shop, customer, order...",
    allStatus: "All Status",
    orderId: "Job ID",
    shop: "Shop",
    customer: "Receiver",
    pickupDate: "Pickup",
    date: "Created",
    original: "Original Amt",
    deliveryFee: "Deli Fee",
    amount: "Collect Amt",
    channel: "Channel",
    paymentType: "Pay Type",
    payment: "Payment",
    status: "Status",
    action: "Action",
    found: "jobs found",
    noOrders: "No delivery jobs found",
    paid: "Paid",
    unpaid: "Unpaid",
    partial: "Partial",
    processing: "Processing",
    shipping: "Shipping",
    completed: "Completed",
    cancelled: "Cancelled",
    pendingLabel: "Pending",
    detail: "Job Details",
    phone: "Phone",
    phone2: "Phone 2",
    address: "Address",
    note: "Note",
    close: "Close",
    showing: "Showing",
    of: "of",
    previous: "Previous",
    next: "Next",
    perPage: "per page",
    createTitle: "Create Delivery Job",
    selectShop: "Select shop",
    selectCustomer: "Select receiver",
    cashPaid: "Cash Paid",
    deliChgsOnly: "Deli Chgs Only",
    packageOnly: "Package Only",
    channelDelivery: "Delivery",
    channelRoyal: "Royal",
    channelFreelance: "Freelance",
    channelGate: "Gate",
    channelNotDelivery: "Not Delivery",
    channelReturn: "Return",
    save: "Create Job",
    cancel: "Cancel",
    shopRequired: "Shop is required.",
    customerRequired: "Receiver is required.",
    creating: "Saving…",
    loading: "Loading…",
    noShops: "No shops available.",
    noCustomers: "No receivers available.",
    noNote: "No note",
  },
  my: {
    title: "အော်ဒါများ",
    description: "ဆိုင်မှ လက်ခံသူသို့ ပို့ဆောင်မှုများကို စီမံရန်",
    dashboard: "ပင်မစာမျက်နှာ",
    create: "အလုပ်အသစ်",
    total: "အလုပ်စုစုပေါင်း",
    pending: "စောင့်ဆိုင်းနေသောအလုပ်",
    revenue: "ကောက်ခံငွေစုစုပေါင်း",
    all: "အလုပ်အားလုံး",
    search: "ဆိုင်၊ လက်ခံသူ၊ အော်ဒါရှာရန်...",
    allStatus: "အခြေအနေအားလုံး",
    orderId: "အလုပ်နံပါတ်",
    shop: "ဆိုင်",
    customer: "လက်ခံသူ",
    pickupDate: "ကောက်ယူရက်",
    date: "ဖန်တီးရက်",
    original: "မူရင်းငွေ",
    deliveryFee: "ပို့ဆောင်ခ",
    amount: "ကောက်ခံငွေ",
    channel: "လမ်းကြောင်း",
    paymentType: "ငွေပေးအမျိုးအစား",
    payment: "ငွေပေးချေမှု",
    status: "အခြေအနေ",
    action: "လုပ်ဆောင်ချက်",
    found: "ခု တွေ့ရှိသည်",
    noOrders: "ပို့ဆောင်မှုအလုပ်မတွေ့ပါ",
    paid: "ပေးချေပြီး",
    unpaid: "မပေးချေရသေး",
    partial: "တစ်စိတ်တစ်ပိုင်း",
    processing: "လုပ်ဆောင်နေဆဲ",
    shipping: "ပို့ဆောင်နေဆဲ",
    completed: "ပြီးဆုံး",
    cancelled: "ပယ်ဖျက်",
    pendingLabel: "စောင့်ဆိုင်းဆဲ",
    detail: "အလုပ်အချက်အလက်",
    phone: "ဖုန်း",
    phone2: "ဖုန်း ၂",
    address: "လိပ်စာ",
    note: "မှတ်ချက်",
    close: "ပိတ်ရန်",
    showing: "ပြသနေသည်",
    of: "စုစုပေါင်း",
    previous: "နောက်သို့",
    next: "ရှေ့သို့",
    perPage: "ခု / စာမျက်နှာ",
    createTitle: "ပို့ဆောင်မှုအလုပ်အသစ်",
    selectShop: "ဆိုင်ရွေးရန်",
    selectCustomer: "လက်ခံသူရွေးရန်",
    cashPaid: "Cash Paid",
    deliChgsOnly: "Deli Chgs Only",
    packageOnly: "Package Only",
    channelDelivery: "Delivery",
    channelRoyal: "Royal",
    channelFreelance: "Freelance",
    channelGate: "Gate",
    channelNotDelivery: "Not Delivery",
    channelReturn: "Return",
    save: "အလုပ်ဖန်တီးရန်",
    cancel: "ပယ်ဖျက်ရန်",
    shopRequired: "ဆိုင်လိုအပ်သည်။",
    customerRequired: "လက်ခံသူလိုအပ်သည်။",
    creating: "သိမ်းနေသည်…",
    loading: "ဖွင့်နေသည်…",
    noShops: "ဆိုင်မရှိပါ။",
    noCustomers: "လက်ခံသူမရှိပါ။",
    noNote: "မှတ်ချက်မရှိပါ",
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

function todayInputValue() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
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
  const [shopOptions, setShopOptions] = useState<ApiShop[]>([]);
  const [customerOptions, setCustomerOptions] = useState<CustomerRow[]>([]);
  const [createShopId, setCreateShopId] = useState("");
  const [createCustomerId, setCreateCustomerId] = useState("");
  const [createPickupDate, setCreatePickupDate] = useState(todayInputValue);
  const [createOriginalAmount, setCreateOriginalAmount] = useState("");
  const [createDeliveryFee, setCreateDeliveryFee] = useState("");
  const [createPaymentType, setCreatePaymentType] =
    useState<ApiOrderPaymentType>("cash_paid");
  const [createChannel, setCreateChannel] =
    useState<ApiFulfillmentChannel>("delivery");
  const [createNote, setCreateNote] = useState("");
  const [createError, setCreateError] = useState("");
  const [creating, setCreating] = useState(false);
  const [loadingOptions, setLoadingOptions] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadToken, setReloadToken] = useState(0);

  const previewTotal = useMemo(() => {
    const original = Number(createOriginalAmount) || 0;
    const fee = Number(createDeliveryFee) || 0;
    return original + fee;
  }, [createOriginalAmount, createDeliveryFee]);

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

  const paymentTypeLabel = (value: ApiOrderPaymentType) => {
    const labels: Record<ApiOrderPaymentType, string> = {
      cash_paid: t.cashPaid,
      deli_chgs_only: t.deliChgsOnly,
      package_only: t.packageOnly,
    };
    return labels[value] ?? value;
  };

  const channelLabel = (value: ApiFulfillmentChannel) => {
    const labels: Record<ApiFulfillmentChannel, string> = {
      delivery: t.channelDelivery,
      royal: t.channelRoyal,
      freelance: t.channelFreelance,
      gate: t.channelGate,
      not_delivery: t.channelNotDelivery,
      return: t.channelReturn,
    };
    return labels[value] ?? value;
  };

  function resetCreateForm() {
    setCreateShopId("");
    setCreateCustomerId("");
    setCreatePickupDate(todayInputValue());
    setCreateOriginalAmount("");
    setCreateDeliveryFee("");
    setCreatePaymentType("cash_paid");
    setCreateChannel("delivery");
    setCreateNote("");
    setCreateError("");
  }

  async function openCreate() {
    resetCreateForm();
    setShowCreate(true);
    setLoadingOptions(true);

    try {
      const [shopsResult, customersResult] = await Promise.all([
        listShops({ page: 1, pageSize: 100, isActive: true }),
        listCustomers({ page: 1, pageSize: 100, isActive: true }),
      ]);

      setShopOptions(shopsResult.shops);
      setCustomerOptions(customersResult.customers);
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

    if (!createShopId) {
      setCreateError(t.shopRequired);
      return;
    }

    if (!createCustomerId) {
      setCreateError(t.customerRequired);
      return;
    }

    setCreating(true);
    setCreateError("");

    try {
      await createOrder({
        shop: Number(createShopId),
        customer: Number(createCustomerId),
        pickup_date: createPickupDate || undefined,
        original_amount: createOriginalAmount || "0",
        delivery_fee: createDeliveryFee || "0",
        payment_type: createPaymentType,
        fulfillment_channel: createChannel,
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
                    className="w-36 bg-transparent text-sm text-neutral-900 outline-none placeholder:text-neutral-400 sm:w-52"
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
              <table className="w-full min-w-[1100px] text-left text-sm">
                <thead className="bg-neutral-50">
                  <tr className="border-b border-neutral-200">
                    <th className="px-5 py-4 text-xs font-bold uppercase tracking-wide text-neutral-600">
                      {t.orderId}
                    </th>
                    <th className="px-5 py-4 text-xs font-bold uppercase tracking-wide text-neutral-600">
                      {t.shop}
                    </th>
                    <th className="px-5 py-4 text-xs font-bold uppercase tracking-wide text-neutral-600">
                      {t.customer}
                    </th>
                    <th className="px-5 py-4 text-xs font-bold uppercase tracking-wide text-neutral-600">
                      {t.pickupDate}
                    </th>
                    <th className="px-5 py-4 text-xs font-bold uppercase tracking-wide text-neutral-600">
                      {t.original}
                    </th>
                    <th className="px-5 py-4 text-xs font-bold uppercase tracking-wide text-neutral-600">
                      {t.deliveryFee}
                    </th>
                    <th className="px-5 py-4 text-xs font-bold uppercase tracking-wide text-neutral-600">
                      {t.amount}
                    </th>
                    <th className="px-5 py-4 text-xs font-bold uppercase tracking-wide text-neutral-600">
                      {t.channel}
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

                      <td className="px-5 py-5 font-semibold text-neutral-950">
                        {order.shop}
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
                        {order.pickupDate}
                      </td>

                      <td className="whitespace-nowrap px-5 py-5 font-bold tabular-nums text-neutral-950">
                        {formatMoney(order.originalAmount)}
                      </td>

                      <td className="whitespace-nowrap px-5 py-5 font-bold tabular-nums text-neutral-950">
                        {formatMoney(order.deliveryFee)}
                      </td>

                      <td className="whitespace-nowrap px-5 py-5">
                        <span className="font-bold tabular-nums text-neutral-950">
                          {formatMoney(order.amount)}
                        </span>
                        <span className="ml-1 text-xs font-semibold text-neutral-600">
                          MMK
                        </span>
                      </td>

                      <td className="px-5 py-5 text-neutral-800">
                        {channelLabel(order.channel)}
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
                        colSpan={10}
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
                  <span className="font-semibold text-neutral-950">
                    {startItem}-{endItem}
                  </span>{" "}
                  {t.of}{" "}
                  <span className="font-semibold text-neutral-950">
                    {resultCount}
                  </span>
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
                  disabled={
                    currentPage >= totalPages || resultCount === 0 || loading
                  }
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
            className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-lg font-bold text-neutral-950">{t.detail}</h2>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="rounded-lg p-2 text-neutral-500 hover:bg-neutral-100"
                aria-label="Close"
              >
                <X size={20} />
              </button>
            </div>

            <div className="mb-5">
              <p className="text-xl font-bold text-neutral-950">
                {selectedOrder.id}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <Badge
                  value={selectedOrder.status}
                  label={statusLabel(selectedOrder.status)}
                />
                <Badge
                  value={selectedOrder.payment}
                  label={statusLabel(selectedOrder.payment)}
                />
              </div>
            </div>

            <div className="space-y-4 text-sm">
              <div>
                <p className="mb-1 text-neutral-500">{t.shop}</p>
                <p className="flex items-center gap-2 font-semibold text-neutral-900">
                  <Store size={15} />
                  {selectedOrder.shop}
                </p>
              </div>

              <div>
                <p className="mb-1 text-neutral-500">{t.customer}</p>
                <p className="flex items-center gap-2 font-semibold text-neutral-900">
                  <User size={15} />
                  {selectedOrder.customer}
                </p>
              </div>

              <div>
                <p className="mb-1 text-neutral-500">{t.phone}</p>
                <p className="flex items-center gap-2 font-semibold text-neutral-900">
                  <Phone size={15} />
                  {selectedOrder.phone}
                </p>
              </div>

              <div>
                <p className="mb-1 text-neutral-500">{t.phone2}</p>
                <p className="font-semibold text-neutral-900">
                  {selectedOrder.phone2}
                </p>
              </div>

              <div>
                <p className="mb-1 text-neutral-500">{t.address}</p>
                <p className="flex items-center gap-2 font-semibold text-neutral-900">
                  <MapPin size={15} />
                  {selectedOrder.address}
                </p>
              </div>

              <div>
                <p className="mb-1 text-neutral-500">{t.pickupDate}</p>
                <p className="flex items-center gap-2 font-semibold text-neutral-900">
                  <CalendarDays size={15} />
                  {selectedOrder.pickupDate}
                </p>
              </div>

              <div>
                <p className="mb-1 text-neutral-500">{t.channel}</p>
                <p className="flex items-center gap-2 font-semibold text-neutral-900">
                  <Truck size={15} />
                  {channelLabel(selectedOrder.channel)}
                </p>
              </div>

              <div>
                <p className="mb-1 text-neutral-500">{t.paymentType}</p>
                <p className="flex items-center gap-2 font-semibold text-neutral-900">
                  <CreditCard size={15} />
                  {paymentTypeLabel(selectedOrder.paymentType)}
                </p>
              </div>

              <div className="grid grid-cols-3 gap-3 border-t border-neutral-100 pt-4">
                <div>
                  <p className="text-xs text-neutral-500">{t.original}</p>
                  <p className="mt-1 font-bold text-neutral-950">
                    {formatMoney(selectedOrder.originalAmount)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-neutral-500">{t.deliveryFee}</p>
                  <p className="mt-1 font-bold text-neutral-950">
                    {formatMoney(selectedOrder.deliveryFee)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-neutral-500">{t.amount}</p>
                  <p className="mt-1 font-bold text-neutral-950">
                    {formatMoney(selectedOrder.amount)} MMK
                  </p>
                </div>
              </div>

              <div>
                <p className="mb-1 text-neutral-500">{t.note}</p>
                <p className="font-semibold text-neutral-900">
                  {selectedOrder.note || t.noNote}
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
                disabled={creating}
                className="rounded-lg p-2 text-neutral-500 hover:bg-neutral-100 disabled:opacity-40"
                aria-label="Close"
              >
                <X size={20} />
              </button>
            </div>

            <form className="space-y-4" onSubmit={handleCreate}>
              <div>
                <label className="mb-1 block text-sm text-neutral-500">
                  {t.shop}
                </label>
                <select
                  value={createShopId}
                  onChange={(e) => setCreateShopId(e.target.value)}
                  disabled={creating || loadingOptions}
                  className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2.5 text-sm text-neutral-900 outline-none focus:border-orange-400"
                >
                  <option value="">{t.selectShop}</option>
                  {shopOptions.map((shop) => (
                    <option key={shop.id} value={shop.id}>
                      {shop.name}
                    </option>
                  ))}
                </select>
                {!loadingOptions && shopOptions.length === 0 ? (
                  <p className="mt-1 text-xs text-neutral-500">{t.noShops}</p>
                ) : null}
              </div>

              <div>
                <label className="mb-1 block text-sm text-neutral-500">
                  {t.customer}
                </label>
                <select
                  value={createCustomerId}
                  onChange={(e) => setCreateCustomerId(e.target.value)}
                  disabled={creating || loadingOptions}
                  className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2.5 text-sm text-neutral-900 outline-none focus:border-orange-400"
                >
                  <option value="">{t.selectCustomer}</option>
                  {customerOptions.map((customer) => (
                    <option key={customer.id} value={customer.id}>
                      {customer.name} ({customer.phone})
                    </option>
                  ))}
                </select>
                {!loadingOptions && customerOptions.length === 0 ? (
                  <p className="mt-1 text-xs text-neutral-500">
                    {t.noCustomers}
                  </p>
                ) : null}
              </div>

              <div>
                <label className="mb-1 block text-sm text-neutral-500">
                  {t.pickupDate}
                </label>
                <input
                  type="date"
                  value={createPickupDate}
                  onChange={(e) => setCreatePickupDate(e.target.value)}
                  disabled={creating}
                  className="w-full rounded-xl border border-neutral-300 px-3 py-2.5 text-sm text-neutral-900 outline-none focus:border-orange-400"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-sm text-neutral-500">
                    {t.original}
                  </label>
                  <input
                    value={createOriginalAmount}
                    onChange={(e) => setCreateOriginalAmount(e.target.value)}
                    disabled={creating}
                    inputMode="decimal"
                    placeholder="0"
                    className="w-full rounded-xl border border-neutral-300 px-3 py-2.5 text-sm text-neutral-900 outline-none focus:border-orange-400"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm text-neutral-500">
                    {t.deliveryFee}
                  </label>
                  <input
                    value={createDeliveryFee}
                    onChange={(e) => setCreateDeliveryFee(e.target.value)}
                    disabled={creating}
                    inputMode="decimal"
                    placeholder="0"
                    className="w-full rounded-xl border border-neutral-300 px-3 py-2.5 text-sm text-neutral-900 outline-none focus:border-orange-400"
                  />
                </div>
              </div>

              <p className="text-sm text-neutral-600">
                {t.amount}:{" "}
                <span className="font-semibold text-neutral-950">
                  {formatMoney(previewTotal)} MMK
                </span>
              </p>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-sm text-neutral-500">
                    {t.paymentType}
                  </label>
                  <select
                    value={createPaymentType}
                    onChange={(e) =>
                      setCreatePaymentType(
                        e.target.value as ApiOrderPaymentType,
                      )
                    }
                    disabled={creating}
                    className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2.5 text-sm text-neutral-900 outline-none focus:border-orange-400"
                  >
                    <option value="cash_paid">{t.cashPaid}</option>
                    <option value="deli_chgs_only">{t.deliChgsOnly}</option>
                    <option value="package_only">{t.packageOnly}</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-sm text-neutral-500">
                    {t.channel}
                  </label>
                  <select
                    value={createChannel}
                    onChange={(e) =>
                      setCreateChannel(e.target.value as ApiFulfillmentChannel)
                    }
                    disabled={creating}
                    className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2.5 text-sm text-neutral-900 outline-none focus:border-orange-400"
                  >
                    <option value="delivery">{t.channelDelivery}</option>
                    <option value="royal">{t.channelRoyal}</option>
                    <option value="freelance">{t.channelFreelance}</option>
                    <option value="gate">{t.channelGate}</option>
                    <option value="not_delivery">{t.channelNotDelivery}</option>
                    <option value="return">{t.channelReturn}</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-sm text-neutral-500">
                  {t.note}
                </label>
                <textarea
                  value={createNote}
                  onChange={(e) => setCreateNote(e.target.value)}
                  disabled={creating}
                  rows={3}
                  className="w-full resize-none rounded-xl border border-neutral-300 px-3 py-2.5 text-sm text-neutral-900 outline-none focus:border-orange-400"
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
