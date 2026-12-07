"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import Sidebar from "@/components/Sidebar";
import { useLanguage } from "@/components/i18n/LanguageProvider";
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
} from "lucide-react";

type Order = {
  id: string;
  customer: string;
  phone: string;
  date: string;
  amount: number;
  payment: "Paid" | "Unpaid" | "Partial";
  status: "Pending" | "Processing" | "Shipping" | "Completed" | "Cancelled";
};

const initialOrders: Order[] = [
  {
    id: "ORD-1024",
    customer: "Aung Aung",
    phone: "09 123456789",
    date: "Dec 07, 2026",
    amount: 125000,
    payment: "Paid",
    status: "Completed",
  },
  {
    id: "ORD-1025",
    customer: "Su Su",
    phone: "09 987654321",
    date: "Dec 07, 2026",
    amount: 85000,
    payment: "Unpaid",
    status: "Processing",
  },
  {
    id: "ORD-1026",
    customer: "Mg Mg",
    phone: "09 456789123",
    date: "Dec 06, 2026",
    amount: 240000,
    payment: "Paid",
    status: "Shipping",
  },
  {
    id: "ORD-1027",
    customer: "Hla Hla",
    phone: "09 789123456",
    date: "Dec 06, 2026",
    amount: 65000,
    payment: "Partial",
    status: "Pending",
  },
  {
    id: "ORD-1028",
    customer: "Kyaw Kyaw",
    phone: "09 321654987",
    date: "Dec 05, 2026",
    amount: 150000,
    payment: "Paid",
    status: "Completed",
  },
  {
    id: "ORD-1029",
    customer: "Mya Mya",
    phone: "09 222333444",
    date: "Dec 05, 2026",
    amount: 95000,
    payment: "Unpaid",
    status: "Pending",
  },
  {
    id: "ORD-1030",
    customer: "Ko Ko",
    phone: "09 444555666",
    date: "Dec 04, 2026",
    amount: 180000,
    payment: "Paid",
    status: "Shipping",
  },
  {
    id: "ORD-1031",
    customer: "Thiri",
    phone: "09 777888999",
    date: "Dec 04, 2026",
    amount: 75000,
    payment: "Partial",
    status: "Processing",
  },
  {
    id: "ORD-1032",
    customer: "Nay Nay",
    phone: "09 111222333",
    date: "Dec 03, 2026",
    amount: 320000,
    payment: "Paid",
    status: "Completed",
  },
  {
    id: "ORD-1033",
    customer: "Zaw Zaw",
    phone: "09 555666777",
    date: "Dec 03, 2026",
    amount: 110000,
    payment: "Unpaid",
    status: "Cancelled",
  },
  {
    id: "ORD-1034",
    customer: "Ei Ei",
    phone: "09 888999000",
    date: "Dec 02, 2026",
    amount: 210000,
    payment: "Paid",
    status: "Completed",
  },
  {
    id: "ORD-1035",
    customer: "Min Min",
    phone: "09 333444555",
    date: "Dec 02, 2026",
    amount: 45000,
    payment: "Partial",
    status: "Pending",
  },
];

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
      className={`inline-flex whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold ${statusStyles[value]}`}
    >
      {label}
    </span>
  );
}

export default function OrdersPage() {
  const { language } = useLanguage();
  const t = translations[language];

  const [orders] = useState(initialOrders);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      const query = search.toLowerCase();

      const matchesSearch =
        order.id.toLowerCase().includes(query) ||
        order.customer.toLowerCase().includes(query) ||
        order.phone.includes(search);

      const matchesStatus = status === "All" || order.status === status;

      return matchesSearch && matchesStatus;
    });
  }, [orders, search, status]);

  const totalAmount = orders.reduce((sum, order) => sum + order.amount, 0);

  const pendingCount = orders.filter(
    (order) => order.status === "Pending",
  ).length;

  const totalPages = Math.ceil(filteredOrders.length / pageSize);

  const paginatedOrders = filteredOrders.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );

  const startItem =
    filteredOrders.length === 0 ? 0 : (currentPage - 1) * pageSize + 1;

  const endItem = Math.min(currentPage * pageSize, filteredOrders.length);

  const pageNumbers = Array.from(
    { length: totalPages },
    (_, index) => index + 1,
  );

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

  const formatMoney = (amount: number) => amount.toLocaleString();

  return (
    <div className="flex min-h-screen w-full bg-[#f8f9fb]">
      <Sidebar />

      <main className="min-h-screen min-w-0 flex-1 bg-[#f8f9fb] p-5 pt-20 md:p-8 md:pt-8">
        <div className="w-full space-y-7">
          {/* Header */}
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

            <button className="flex items-center gap-2 rounded-xl bg-orange-500 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-orange-600">
              <Plus size={18} />
              {t.create}
            </button>
          </div>

          {/* Statistics */}
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-neutral-200 bg-white p-5">
              <p className="text-sm font-medium text-neutral-600">{t.total}</p>
              <p className="mt-3 text-2xl font-bold text-neutral-950">
                {orders.length}
              </p>
            </div>

            <div className="rounded-2xl border border-neutral-200 bg-white p-5">
              <p className="text-sm font-medium text-neutral-600">
                {t.pending}
              </p>
              <p className="mt-3 text-2xl font-bold text-neutral-950">
                {pendingCount}
              </p>
            </div>

            <div className="rounded-2xl border border-neutral-200 bg-white p-5">
              <p className="text-sm font-medium text-neutral-600">
                {t.revenue}
              </p>
              <p className="mt-3 text-2xl font-bold text-neutral-950">
                {formatMoney(totalAmount)}
                <span className="ml-2 text-sm font-semibold text-neutral-600">
                  MMK
                </span>
              </p>
            </div>
          </section>

          {/* Orders Table */}
          <section className="w-full overflow-hidden rounded-2xl border border-neutral-200 bg-white">
            {/* Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-200 p-5">
              <div>
                <h2 className="font-bold text-neutral-950">{t.all}</h2>
                <p className="mt-1 text-xs font-medium text-neutral-500">
                  {filteredOrders.length} {t.found}
                </p>
              </div>

              <div className="flex flex-wrap gap-3">
                <div className="flex items-center gap-2 rounded-xl border border-neutral-300 bg-white px-3 py-2.5">
                  <Search size={17} className="shrink-0 text-neutral-500" />

                  <input
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setCurrentPage(1);
                    }}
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

            {/* Table */}
            <div className="w-full overflow-x-auto">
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
                  {paginatedOrders.map((order) => (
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
                          onClick={() => setSelectedOrder(order)}
                          aria-label={`View ${order.id}`}
                          className="inline-flex rounded-lg p-2 text-neutral-600 transition hover:bg-orange-100 hover:text-orange-700"
                        >
                          <Eye size={18} />
                        </button>
                      </td>
                    </tr>
                  ))}

                  {filteredOrders.length === 0 && (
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

            {/* Pagination */}
            <div className="flex flex-col gap-4 border-t border-neutral-200 bg-white px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-3 text-sm text-neutral-600">
                <span>
                  {t.showing}{" "}
                  <strong className="text-neutral-950">
                    {startItem}-{endItem}
                  </strong>{" "}
                  {t.of}{" "}
                  <strong className="text-neutral-950">
                    {filteredOrders.length}
                  </strong>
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
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage((page) => page - 1)}
                  className="flex items-center gap-1 rounded-lg border border-neutral-200 px-3 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronLeft size={16} />
                  <span className="hidden sm:inline">{t.previous}</span>
                </button>

                {pageNumbers.map((page) => (
                  <button
                    key={page}
                    onClick={() => setCurrentPage(page)}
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
                  disabled={currentPage >= totalPages || totalPages === 0}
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

      {/* Order Detail Modal */}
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
              onClick={() => setSelectedOrder(null)}
              className="mt-6 w-full rounded-xl bg-neutral-900 px-4 py-3 text-sm font-semibold text-white hover:bg-neutral-800"
            >
              {t.close}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
