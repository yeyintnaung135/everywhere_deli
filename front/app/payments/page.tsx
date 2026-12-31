"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Sidebar from "@/components/Sidebar";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { ApiError } from "@/lib/api";
import { uiCopy } from "@/lib/bilingual";
import { countPayments, listPayments } from "@/lib/payments";
import type {
  ApiPayment,
  ApiPaymentMethod,
  ApiPaymentRecordStatus,
} from "@/lib/types";
import {
  Search,
  Filter,
  Eye,
  Wallet,
  CheckCircle2,
  Clock3,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  X,
  CalendarDays,
  Hash,
  CreditCard,
  StickyNote,
} from "lucide-react";

const translations = {
  en: {
    title: "Payments",
    description: "Receiver collect payments for delivery jobs.",
    total: "Total Payments",
    completed: "Completed",
    pending: "Pending",
    all: "All Payments",
    search: "Search order, reference, note...",
    allMethods: "All Methods",
    allStatus: "All Status",
    date: "Date",
    order: "Job",
    amount: "Amount",
    method: "Method",
    status: "Status",
    reference: "Reference",
    action: "Action",
    found: "payments found",
    noPayments: "No payments found",
    detail: "Payment Details",
    note: "Note",
    paidAt: "Paid At",
    close: "Close",
    showing: "Showing",
    of: "of",
    previous: "Previous",
    next: "Next",
    perPage: "per page",
    loading: "Loading…",
    cash: "Cash",
    kpay: "KPay",
    ayaPay: "AYA Pay",
    completedLabel: "Completed",
    pendingLabel: "Pending",
    failedLabel: "Failed",
    refundedLabel: "Refunded",
    noReference: "No reference",
    noNote: "No note",
  },
  my: {
    title: "ငွေပေးချေမှုများ",
    description: "ပို့ဆောင်မှုအလုပ်များအတွက် လက်ခံသူထံမှ ကောက်ခံငွေများ။",
    total: "ငွေပေးချေမှုစုစုပေါင်း",
    completed: "ပြီးစီး",
    pending: "စောင့်ဆိုင်း",
    all: "ငွေပေးချေမှုအားလုံး",
    search: "အလုပ်၊ ကိုးကား၊ မှတ်ချက်ရှာရန်...",
    allMethods: "နည်းလမ်းအားလုံး",
    allStatus: "အခြေအနေအားလုံး",
    date: "ရက်စွဲ",
    order: "အလုပ်",
    amount: "ပမာဏ",
    method: "နည်းလမ်း",
    status: "အခြေအနေ",
    reference: "ကိုးကား",
    action: "လုပ်ဆောင်ချက်",
    found: "ခု တွေ့ရှိသည်",
    noPayments: "ငွေပေးချေမှုမတွေ့ပါ",
    detail: "ငွေပေးချေမှုအချက်အလက်",
    note: "မှတ်ချက်",
    paidAt: "ပေးချေသည့်အချိန်",
    close: "ပိတ်ရန်",
    showing: "ပြသနေသည်",
    of: "စုစုပေါင်း",
    previous: "နောက်သို့",
    next: "ရှေ့သို့",
    perPage: "ခု / စာမျက်နှာ",
    loading: "ဖွင့်နေသည်…",
    cash: "ငွေသား",
    kpay: "KPay",
    ayaPay: "AYA Pay",
    completedLabel: "ပြီးစီး",
    pendingLabel: "စောင့်ဆိုင်း",
    failedLabel: "မအောင်မြင်",
    refundedLabel: "ပြန်အမ်း",
    noReference: "ကိုးကားမရှိပါ",
    noNote: "မှတ်ချက်မရှိပါ",
  },
};

const statusStyles: Record<ApiPaymentRecordStatus, string> = {
  completed: "bg-green-50 text-green-800",
  pending: "bg-amber-50 text-amber-800",
  failed: "bg-red-50 text-red-800",
  refunded: "bg-neutral-100 text-neutral-700",
};

function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    return error.message || "Request failed.";
  }

  if (error instanceof Error) {
    return error.message;
  }

  return "Request failed.";
}

function formatMetric(value: number | null | undefined): string {
  if (value == null) {
    return "—";
  }

  return value.toLocaleString();
}

function formatMoney(value: string | number): string {
  const amount = Number(value) || 0;
  return amount.toLocaleString();
}

function formatDisplayDate(iso: string | null): string {
  if (!iso) {
    return "—";
  }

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

export default function PaymentsPage() {
  const { language } = useLanguage();
  const t = uiCopy(language, translations);

  const [payments, setPayments] = useState<ApiPayment[]>([]);
  const [resultCount, setResultCount] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [completedCount, setCompletedCount] = useState(0);
  const [pendingCount, setPendingCount] = useState(0);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [method, setMethod] = useState("All");
  const [status, setStatus] = useState("All");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);
  const [selectedPayment, setSelectedPayment] = useState<ApiPayment | null>(
    null,
  );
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
    const [total, completed, pending] = await Promise.all([
      countPayments(),
      countPayments({ status: "completed" }),
      countPayments({ status: "pending" }),
    ]);

    setTotalCount(total);
    setCompletedCount(completed);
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
        const { payments: rows, meta } = await listPayments({
          page: currentPage,
          pageSize,
          search,
          method:
            method === "All" ? null : (method as ApiPaymentMethod),
          status:
            status === "All" ? null : (status as ApiPaymentRecordStatus),
        });

        if (cancelled) {
          return;
        }

        setPayments(rows);
        setResultCount(meta.count);

        const pageCount = Math.max(1, Math.ceil(meta.count / pageSize) || 1);
        if (meta.count > 0 && currentPage > pageCount) {
          setCurrentPage(pageCount);
        }
      } catch (err) {
        if (!cancelled) {
          setError(getErrorMessage(err));
          setPayments([]);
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
  }, [currentPage, pageSize, search, method, status, reloadToken]);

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

  const methodLabel = (value: ApiPaymentMethod) => {
    const labels: Record<ApiPaymentMethod, string> = {
      cash: t.cash,
      kpay: t.kpay,
      aya_pay: t.ayaPay,
    };
    return labels[value] ?? value;
  };

  const statusLabel = (value: ApiPaymentRecordStatus) => {
    const labels: Record<ApiPaymentRecordStatus, string> = {
      completed: t.completedLabel,
      pending: t.pendingLabel,
      failed: t.failedLabel,
      refunded: t.refundedLabel,
    };
    return labels[value] ?? value;
  };

  return (
    <div className="flex min-h-screen w-full bg-[#f8f9fb]">
      <Sidebar />

      <main className="min-h-screen min-w-0 flex-1 bg-[#f8f9fb] p-5 pt-20 md:p-8 md:pt-8">
        <div className="w-full space-y-7">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="mb-2 text-sm font-medium text-neutral-500">
                <Link href="/" className="hover:text-orange-600">
                  {uiCopy(language, {
                    en: "Dashboard",
                    my: "ပင်မစာမျက်နှာ",
                  })}
                </Link>
                <span className="mx-2">/</span>
                <span className="text-neutral-800">{t.title}</span>
              </div>

              <h1 className="text-2xl font-bold text-neutral-950">{t.title}</h1>

              <p className="mt-1 text-sm text-neutral-600">{t.description}</p>
            </div>
          </div>

          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <div className="rounded-2xl border border-neutral-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-neutral-600">
                  {t.total}
                </p>
                <Wallet size={20} className="text-orange-500" />
              </div>
              <p className="mt-4 text-2xl font-bold text-neutral-950">
                {formatMetric(totalCount)}
              </p>
            </div>

            <div className="rounded-2xl border border-neutral-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-neutral-600">
                  {t.completed}
                </p>
                <CheckCircle2 size={20} className="text-green-600" />
              </div>
              <p className="mt-4 text-2xl font-bold text-neutral-950">
                {formatMetric(completedCount)}
              </p>
            </div>

            <div className="rounded-2xl border border-neutral-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-neutral-600">
                  {t.pending}
                </p>
                <Clock3 size={20} className="text-amber-600" />
              </div>
              <p className="mt-4 text-2xl font-bold text-neutral-950">
                {formatMetric(pendingCount)}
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
                <div className="flex items-center gap-2 rounded-xl border border-neutral-300 px-3 py-2.5">
                  <Search size={17} className="text-neutral-500" />

                  <input
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    placeholder={t.search}
                    className="w-36 bg-transparent text-sm text-neutral-900 outline-none placeholder:text-neutral-400 sm:w-52"
                  />
                </div>

                <div className="flex items-center gap-2 rounded-xl border border-neutral-300 px-3">
                  <Filter size={16} className="text-neutral-500" />

                  <select
                    value={method}
                    onChange={(e) => {
                      setMethod(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="bg-transparent py-2.5 text-sm text-neutral-800 outline-none"
                  >
                    <option value="All">{t.allMethods}</option>
                    <option value="cash">{t.cash}</option>
                    <option value="kpay">{t.kpay}</option>
                    <option value="aya_pay">{t.ayaPay}</option>
                  </select>

                  <ChevronDown size={14} className="text-neutral-500" />
                </div>

                <div className="flex items-center gap-2 rounded-xl border border-neutral-300 px-3">
                  <Filter size={16} className="text-neutral-500" />

                  <select
                    value={status}
                    onChange={(e) => {
                      setStatus(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="bg-transparent py-2.5 text-sm text-neutral-800 outline-none"
                  >
                    <option value="All">{t.allStatus}</option>
                    <option value="completed">{t.completedLabel}</option>
                    <option value="pending">{t.pendingLabel}</option>
                    <option value="failed">{t.failedLabel}</option>
                    <option value="refunded">{t.refundedLabel}</option>
                  </select>

                  <ChevronDown size={14} className="text-neutral-500" />
                </div>
              </div>
            </div>

            <div
              className={`w-full overflow-x-auto ${loading ? "opacity-60" : ""}`}
            >
              <table className="w-full min-w-[960px] text-left text-sm">
                <thead className="bg-neutral-50">
                  <tr className="border-b border-neutral-200">
                    <th className="px-5 py-4 text-xs font-bold uppercase text-neutral-600">
                      {t.date}
                    </th>
                    <th className="px-5 py-4 text-xs font-bold uppercase text-neutral-600">
                      {t.order}
                    </th>
                    <th className="px-5 py-4 text-xs font-bold uppercase text-neutral-600">
                      {t.amount}
                    </th>
                    <th className="px-5 py-4 text-xs font-bold uppercase text-neutral-600">
                      {t.method}
                    </th>
                    <th className="px-5 py-4 text-xs font-bold uppercase text-neutral-600">
                      {t.status}
                    </th>
                    <th className="px-5 py-4 text-xs font-bold uppercase text-neutral-600">
                      {t.reference}
                    </th>
                    <th className="px-5 py-4 text-center text-xs font-bold uppercase text-neutral-600">
                      {t.action}
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-neutral-100">
                  {payments.map((payment) => (
                    <tr
                      key={payment.id}
                      className="transition hover:bg-orange-50/40"
                    >
                      <td className="whitespace-nowrap px-5 py-5 font-medium text-neutral-800">
                        {formatDisplayDate(payment.paid_at || payment.created_at)}
                      </td>

                      <td className="whitespace-nowrap px-5 py-5 font-bold text-neutral-950">
                        {payment.order_number}
                      </td>

                      <td className="whitespace-nowrap px-5 py-5 font-semibold text-neutral-950">
                        {formatMoney(payment.amount)} MMK
                      </td>

                      <td className="whitespace-nowrap px-5 py-5 text-neutral-800">
                        {methodLabel(payment.method)}
                      </td>

                      <td className="px-5 py-5">
                        <span
                          className={`rounded-full px-3 py-1.5 text-xs font-semibold ${statusStyles[payment.status]}`}
                        >
                          {statusLabel(payment.status)}
                        </span>
                      </td>

                      <td className="px-5 py-5 text-neutral-800">
                        {payment.reference_number || "—"}
                      </td>

                      <td className="px-5 py-5 text-center">
                        <button
                          type="button"
                          onClick={() => setSelectedPayment(payment)}
                          aria-label={`View ${payment.order_number}`}
                          className="rounded-lg p-2 text-neutral-600 transition hover:bg-orange-100 hover:text-orange-700"
                        >
                          <Eye size={18} />
                        </button>
                      </td>
                    </tr>
                  ))}

                  {!loading && payments.length === 0 && (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-5 py-12 text-center text-neutral-500"
                      >
                        <Wallet
                          size={28}
                          className="mx-auto mb-3 text-neutral-400"
                        />
                        {t.noPayments}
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

      {selectedPayment && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4"
          onClick={() => setSelectedPayment(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-lg font-bold text-neutral-950">{t.detail}</h2>

              <button
                type="button"
                onClick={() => setSelectedPayment(null)}
                className="rounded-lg p-2 text-neutral-500 hover:bg-neutral-100"
                aria-label="Close"
              >
                <X size={20} />
              </button>
            </div>

            <div className="mb-5">
              <p className="text-xl font-bold text-neutral-950">
                {formatMoney(selectedPayment.amount)} MMK
              </p>
              <div className="mt-2">
                <span
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold ${statusStyles[selectedPayment.status]}`}
                >
                  {statusLabel(selectedPayment.status)}
                </span>
              </div>
            </div>

            <div className="space-y-4 text-sm">
              <div>
                <p className="mb-1 text-neutral-500">{t.order}</p>
                <p className="flex items-center gap-2 font-semibold text-neutral-900">
                  <Hash size={15} />
                  {selectedPayment.order_number}
                </p>
              </div>

              <div>
                <p className="mb-1 text-neutral-500">{t.method}</p>
                <p className="flex items-center gap-2 font-semibold text-neutral-900">
                  <CreditCard size={15} />
                  {methodLabel(selectedPayment.method)}
                </p>
              </div>

              <div>
                <p className="mb-1 text-neutral-500">{t.reference}</p>
                <p className="font-semibold text-neutral-900">
                  {selectedPayment.reference_number || t.noReference}
                </p>
              </div>

              <div>
                <p className="mb-1 text-neutral-500">{t.paidAt}</p>
                <p className="flex items-center gap-2 font-semibold text-neutral-900">
                  <CalendarDays size={15} />
                  {formatDisplayDate(
                    selectedPayment.paid_at || selectedPayment.created_at,
                  )}
                </p>
              </div>

              <div>
                <p className="mb-1 text-neutral-500">{t.note}</p>
                <p className="flex items-center gap-2 font-semibold text-neutral-900">
                  <StickyNote size={15} />
                  {selectedPayment.note || t.noNote}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setSelectedPayment(null)}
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
