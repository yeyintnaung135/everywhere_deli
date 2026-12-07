"use client";

import { useMemo, useState } from "react";
import Sidebar from "@/components/Sidebar";
import Link from "next/link";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import {
  Search,
  Plus,
  Filter,
  Eye,
  ShoppingCart,
  ChevronDown,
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
];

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

const translations = {
  en: {
    dashboard: "Dashboard",
    orders: "Orders",
    description: "Manage and track all customer orders.",
    create: "Create Order",
    total: "Total Orders",
    pending: "Pending Orders",
    amount: "Total Order Amount",
    all: "All Orders",
    found: "orders found",
    search: "Search orders...",
    allStatus: "All Status",
    orderId: "Order ID",
    customer: "Customer",
    date: "Date",
    payment: "Payment",
    status: "Status",
    action: "Action",
    noOrders: "No orders found",
    paid: "Paid",
    unpaid: "Unpaid",
    partial: "Partial",
    processing: "Processing",
    shipping: "Shipping",
    completed: "Completed",
    cancelled: "Cancelled",
  },
  my: {
    dashboard: "ပင်မစာမျက်နှာ",
    orders: "အော်ဒါများ",
    description: "ဖောက်သည်အော်ဒါများကို စီမံခန့်ခွဲရန်",
    create: "အော်ဒါအသစ်",
    total: "အော်ဒါစုစုပေါင်း",
    pending: "စောင့်ဆိုင်းနေသောအော်ဒါ",
    amount: "အော်ဒါတန်ဖိုးစုစုပေါင်း",
    all: "အော်ဒါအားလုံး",
    found: "ခု တွေ့ရှိသည်",
    search: "အော်ဒါရှာရန်...",
    allStatus: "အခြေအနေအားလုံး",
    orderId: "အော်ဒါနံပါတ်",
    customer: "ဖောက်သည်",
    date: "ရက်စွဲ",
    payment: "ငွေပေးချေမှု",
    status: "အခြေအနေ",
    action: "လုပ်ဆောင်ချက်",
    noOrders: "အော်ဒါမတွေ့ပါ",
    paid: "ပေးချေပြီး",
    unpaid: "မပေးချေရသေး",
    partial: "တစ်စိတ်တစ်ပိုင်း",
    processing: "လုပ်ဆောင်နေဆဲ",
    shipping: "ပို့ဆောင်နေဆဲ",
    completed: "ပြီးဆုံး",
    cancelled: "ပယ်ဖျက်",
  },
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

  const statusLabel = (value: string) => {
    const labels: Record<string, string> = {
      Paid: t.paid,
      Unpaid: t.unpaid,
      Partial: t.partial,
      Pending: t.pending,
      Processing: t.processing,
      Shipping: t.shipping,
      Completed: t.completed,
      Cancelled: t.cancelled,
    };

    return labels[value] ?? value;
  };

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
                <span className="text-neutral-800">{t.orders}</span>
              </div>

              <h1 className="text-2xl font-bold tracking-tight text-neutral-950">
                {t.orders}
              </h1>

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
                {orders.filter((o) => o.status === "Pending").length}
              </p>
            </div>

            <div className="rounded-2xl border border-neutral-200 bg-white p-5">
              <p className="text-sm font-medium text-neutral-600">{t.amount}</p>
              <p className="mt-3 text-2xl font-bold text-neutral-950">
                {totalAmount.toLocaleString()}
                <span className="ml-2 text-sm font-semibold text-neutral-600">
                  MMK
                </span>
              </p>
            </div>
          </section>

          {/* Orders Table */}
          <section className="w-full overflow-hidden rounded-2xl border border-neutral-200 bg-white">
            {/* Table Header */}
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
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={t.search}
                    className="w-36 bg-transparent text-sm text-neutral-900 outline-none placeholder:text-neutral-400 sm:w-48"
                  />
                </div>

                <div className="flex items-center gap-2 rounded-xl border border-neutral-300 bg-white px-3">
                  <Filter size={16} className="text-neutral-500" />

                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                    className="bg-transparent py-2.5 text-sm font-medium text-neutral-800 outline-none"
                  >
                    <option value="All">{t.allStatus}</option>
                    <option value="Pending">{t.pending}</option>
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
              <table className="w-full min-w-[850px] table-auto text-left text-sm">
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
                  {filteredOrders.map((order) => (
                    <tr
                      key={order.id}
                      className="transition-colors hover:bg-orange-50/40"
                    >
                      {/* Order ID */}
                      <td className="whitespace-nowrap px-5 py-5">
                        <span className="font-bold tracking-wide text-neutral-950">
                          {order.id}
                        </span>
                      </td>

                      {/* Customer */}
                      <td className="px-5 py-5">
                        <p className="font-semibold text-neutral-900">
                          {order.customer}
                        </p>
                        <p className="mt-1 text-xs font-medium text-neutral-500">
                          {order.phone}
                        </p>
                      </td>

                      {/* Date */}
                      <td className="whitespace-nowrap px-5 py-5 font-medium text-neutral-700">
                        {order.date}
                      </td>

                      {/* Amount */}
                      <td className="whitespace-nowrap px-5 py-5">
                        <span className="font-bold tabular-nums text-neutral-950">
                          {order.amount.toLocaleString()}
                        </span>
                        <span className="ml-1 text-xs font-semibold text-neutral-600">
                          MMK
                        </span>
                      </td>

                      {/* Payment */}
                      <td className="px-5 py-5">
                        <Badge
                          value={order.payment}
                          label={statusLabel(order.payment)}
                        />
                      </td>

                      {/* Status */}
                      <td className="px-5 py-5">
                        <Badge
                          value={order.status}
                          label={statusLabel(order.status)}
                        />
                      </td>

                      {/* Action */}
                      <td className="px-5 py-5 text-center">
                        <button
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
          </section>
        </div>
      </main>
    </div>
  );
}
