"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ShoppingCart,
  Wallet,
  Truck,
  Search,
  Bell,
  Plus,
  Package,
  Clock,
  CheckCircle2,
  Banknote,
} from "lucide-react";

import DateRangeFilter from "@/components/DateRangeFilter";
import Sidebar from "@/components/Sidebar";
import { useAuth } from "@/components/auth/AuthProvider";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { uiCopy } from "@/lib/bilingual";
import { buildOrdersHref, formatDateRangeLabel } from "@/lib/dateRange";
import { countDeliveries } from "@/lib/deliveries";
import { countOrders, getOrderStats, listOrders } from "@/lib/orders";
import { usePersistedDateRange } from "@/lib/usePersistedDateRange";
import {
  displayInitials,
  displayName,
  type OrderPayment,
  type OrderRow,
  type OrderStatusLabel,
} from "@/lib/types";

function formatCount(value: number | null): string {
  if (value == null) {
    return "—";
  }

  return value.toLocaleString();
}

function formatMoney(value: number | null): string {
  if (value == null) {
    return "—";
  }

  return value.toLocaleString();
}

export default function DashboardPage() {
  const { language } = useLanguage();

  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen w-full items-center justify-center bg-[#f8f9fb] text-sm text-neutral-500">
          {uiCopy(language, { en: "Loading...", my: "ဖွင့်နေသည်..." })}
        </div>
      }
    >
      <DashboardPageContent />
    </Suspense>
  );
}

function DashboardPageContent() {
  const { user, canWrite } = useAuth();
  const { t } = useLanguage();
  const {
    createdFrom,
    createdTo,
    setCreatedFrom,
    setCreatedTo,
    ready: dateReady,
  } = usePersistedDateRange();
  const [totalOrders, setTotalOrders] = useState<number | null>(null);
  const [pendingOrders, setPendingOrders] = useState<number | null>(null);
  const [shippingOrders, setShippingOrders] = useState<number | null>(null);
  const [completedOrders, setCompletedOrders] = useState<number | null>(null);
  const [outForDelivery, setOutForDelivery] = useState<number | null>(null);
  const [totalRevenue, setTotalRevenue] = useState<number | null>(null);
  const [outstandingDebt, setOutstandingDebt] = useState<number | null>(null);
  const [royalChgsTotal, setRoyalChgsTotal] = useState<number | null>(null);
  const [recentOrders, setRecentOrders] = useState<OrderRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const dateRangeLabel = useMemo(
    () =>
      formatDateRangeLabel(createdFrom, createdTo, {
        from: t.common.dateFrom,
        to: t.common.dateTo,
        results: t.common.results,
      }),
    [createdFrom, createdTo, t.common.dateFrom, t.common.dateTo, t.common.results],
  );
  const ordersHref = useMemo(
    () => buildOrdersHref({ createdFrom, createdTo }),
    [createdFrom, createdTo],
  );
  const pendingOrdersHref = useMemo(
    () =>
      buildOrdersHref({
        createdFrom,
        createdTo,
        status: "Pending",
      }),
    [createdFrom, createdTo],
  );

  useEffect(() => {
    if (!dateReady) {
      return;
    }

    let cancelled = false;
    const dateParams = {
      createdFrom: createdFrom || null,
      createdTo: createdTo || null,
    };

    async function load() {
      setLoading(true);
      setError("");

      try {
        const [total, pending, shipping, completed, inTransit, recent, stats] =
          await Promise.all([
            countOrders({ excludeStatus: "cancelled", ...dateParams }),
            countOrders({ status: "pending", ...dateParams }),
            countOrders({ status: "shipping", ...dateParams }),
            countOrders({ status: "completed", ...dateParams }),
            countDeliveries({ status: "in_transit", ...dateParams }),
            listOrders({
              page: 1,
              pageSize: 5,
              excludeStatus: "cancelled",
              ...dateParams,
            }),
            getOrderStats(dateParams),
          ]);

        if (cancelled) {
          return;
        }

        setTotalOrders(total);
        setPendingOrders(pending);
        setShippingOrders(shipping);
        setCompletedOrders(completed);
        setOutForDelivery(inTransit);
        setRecentOrders(recent.orders);
        setTotalRevenue(Number(stats.total_revenue) || 0);
        setOutstandingDebt(Number(stats.outstanding_debt) || 0);
        setRoyalChgsTotal(Number(stats.total_royal_charges) || 0);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load dashboard.",
          );
          setRecentOrders([]);
          setTotalRevenue(null);
          setOutstandingDebt(null);
          setRoyalChgsTotal(null);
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
  }, [createdFrom, createdTo, dateReady]);

  const welcomeName = user ? displayName(user) : "Administrator";
  const initials = user ? displayInitials(user) : "AD";

  const statusStyles: Record<OrderStatusLabel, string> = {
    Completed: "bg-green-50 text-green-700",
    Confirmed: "bg-sky-50 text-sky-700",
    Processing: "bg-blue-50 text-blue-700",
    Shipping: "bg-orange-50 text-orange-700",
    Pending: "bg-yellow-50 text-yellow-700",
    Cancelled: "bg-red-50 text-red-700",
  };

  const statusLabels: Record<OrderStatusLabel, string> = {
    Pending: t.orderStatus.pending,
    Confirmed: t.orderStatus.confirmed,
    Processing: t.orderStatus.processing,
    Shipping: t.orderStatus.shipping,
    Completed: t.orderStatus.completed,
    Cancelled: t.orderStatus.cancelled,
  };

  const paymentLabels: Record<OrderPayment, string> = {
    Paid: t.paymentStatus.paid,
    Unpaid: t.paymentStatus.unpaid,
    Partial: t.paymentStatus.partial,
  };

  const stats = [
    {
      title: t.dashboard.totalOrders,
      value: formatCount(totalOrders),
      icon: ShoppingCart,
      showMmk: false,
      href: ordersHref,
    },
    {
      title: t.dashboard.pendingOrders,
      value: formatCount(pendingOrders),
      icon: Clock,
      showMmk: false,
      href: pendingOrdersHref,
    },
    {
      title: t.dashboard.totalRevenue,
      value: formatMoney(totalRevenue),
      icon: Wallet,
      showMmk: true,
      href: ordersHref,
    },
    {
      title: t.dashboard.outstandingDebt,
      value: formatMoney(outstandingDebt),
      icon: Package,
      showMmk: true,
      href: ordersHref,
    },
    {
      title: t.dashboard.royalChgsTotal,
      value: formatMoney(royalChgsTotal),
      icon: Banknote,
      showMmk: true,
      href: ordersHref,
    },
  ];

  function deliveryLabel(status: OrderStatusLabel): string {
    if (status === "Shipping") {
      return t.dashboard.onTheWay;
    }

    if (status === "Completed") {
      return t.dashboard.delivered;
    }

    return "—";
  }

  return (
    <div className="flex min-h-screen w-full bg-[#f8f9fb] text-neutral-900">
      <Sidebar />

      <main className="min-h-screen min-w-0 flex-1 pt-16 lg:pt-0">
        <header className="sticky top-0 z-10 flex h-20 items-center justify-between border-b border-neutral-200 bg-white/90 px-5 backdrop-blur md:px-8">
          <div>
            <h2 className="text-lg font-bold">{t.dashboard.title}</h2>
            <p className="hidden text-xs text-neutral-400 sm:block">
              {t.dashboard.welcomeBack} {welcomeName}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-2 rounded-xl border border-neutral-200 px-3 py-2 md:flex">
              <Search size={17} className="text-neutral-400" />
              <input
                placeholder={t.dashboard.searchPlaceholder}
                className="w-40 bg-transparent text-sm outline-none placeholder:text-neutral-400"
              />
              <kbd className="rounded border border-neutral-200 px-1.5 text-xs text-neutral-400">
                /
              </kbd>
            </div>

            <button
              type="button"
              className="relative rounded-xl border border-neutral-200 p-2.5 text-neutral-500 hover:bg-neutral-50"
              aria-label="Notifications"
            >
              <Bell size={19} />
            </button>

            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-neutral-900 text-xs font-bold text-white">
              {initials}
            </div>
          </div>
        </header>

        <div className="space-y-7 p-5 md:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline gap-3">
                <h1 className="text-2xl font-bold tracking-tight">
                  {t.dashboard.overview}
                </h1>
                {dateRangeLabel ? (
                  <span className="text-lg font-bold text-orange-600">
                    {dateRangeLabel}
                  </span>
                ) : null}
              </div>
              <p className="mt-1 text-sm text-neutral-500">
                {t.dashboard.overviewHint}
              </p>
              {error ? (
                <p className="mt-1 text-xs text-neutral-600">{error}</p>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <DateRangeFilter
                createdFrom={createdFrom}
                createdTo={createdTo}
                fromLabel={t.common.dateFrom}
                toLabel={t.common.dateTo}
                onCreatedFromChange={setCreatedFrom}
                onCreatedToChange={setCreatedTo}
              />

              {canWrite ? (
                <Link
                  href={ordersHref}
                  className="flex items-center gap-2 rounded-xl bg-orange-500 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-orange-600"
                >
                  <Plus size={18} />
                  {t.dashboard.createOrder}
                </Link>
              ) : null}
            </div>
          </div>

          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {stats.map((stat) => {
              const Icon = stat.icon;

              return (
                <Link
                  key={stat.title}
                  href={stat.href}
                  className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm transition hover:border-orange-300"
                >
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-neutral-500">
                      {stat.title}
                    </p>
                    <div className="rounded-xl bg-orange-50 p-2.5 text-orange-500">
                      <Icon size={19} />
                    </div>
                  </div>

                  <div className="mt-5 flex items-end justify-between">
                    <h3 className="text-2xl font-bold tracking-tight">
                      {stat.value}
                      {stat.showMmk ? (
                        <span className="ml-1 text-sm font-medium text-neutral-400">
                          MMK
                        </span>
                      ) : null}
                    </h3>
                  </div>
                </Link>
              );
            })}
          </section>

          <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="flex items-center gap-4 rounded-2xl border border-neutral-200 bg-white p-5">
              <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
                <ShoppingCart size={22} />
              </div>
              <div>
                <p className="text-sm text-neutral-500">
                  {t.dashboard.newOrders}
                </p>
                <p className="mt-1 text-xl font-bold">
                  {formatCount(pendingOrders)}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-4 rounded-2xl border border-neutral-200 bg-white p-5">
              <div className="rounded-xl bg-orange-50 p-3 text-orange-600">
                <Truck size={22} />
              </div>
              <div>
                <p className="text-sm text-neutral-500">
                  {t.dashboard.outForDelivery}
                </p>
                <p className="mt-1 text-xl font-bold">
                  {formatCount(outForDelivery ?? shippingOrders)}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-4 rounded-2xl border border-neutral-200 bg-white p-5">
              <div className="rounded-xl bg-green-50 p-3 text-green-600">
                <CheckCircle2 size={22} />
              </div>
              <div>
                <p className="text-sm text-neutral-500">
                  {t.dashboard.completedToday}
                </p>
                <p className="mt-1 text-xl font-bold">
                  {formatCount(completedOrders)}
                </p>
              </div>
            </div>
          </section>

          <section className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 p-5">
              <div>
                <h3 className="font-bold">{t.dashboard.recentOrders}</h3>
                <p className="mt-1 text-xs text-neutral-400">
                  {t.dashboard.recentOrdersHint}
                </p>
              </div>

              <Link
                href={ordersHref}
                className="text-sm font-semibold text-orange-600 hover:text-orange-700"
              >
                {t.dashboard.viewAll}
              </Link>
            </div>

            <div className={`overflow-x-auto ${loading ? "opacity-60" : ""}`}>
              <table className="w-full min-w-[750px] text-left text-sm">
                <thead className="bg-neutral-50 text-xs uppercase tracking-wide text-neutral-400">
                  <tr>
                    <th className="px-5 py-4 font-semibold">
                      {t.dashboard.orderId}
                    </th>
                    <th className="px-5 py-4 font-semibold">
                      {t.dashboard.customer}
                    </th>
                    <th className="px-5 py-4 font-semibold">
                      {t.dashboard.amount}
                    </th>
                    <th className="px-5 py-4 font-semibold">
                      {t.dashboard.payment}
                    </th>
                    <th className="px-5 py-4 font-semibold">
                      {t.dashboard.delivery}
                    </th>
                    <th className="px-5 py-4 font-semibold">
                      {t.dashboard.status}
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-neutral-100">
                  {recentOrders.map((order) => (
                    <tr
                      key={order.id}
                      className="transition hover:bg-neutral-50"
                    >
                      <td className="px-5 py-4 font-semibold text-neutral-900">
                        {order.id}
                      </td>
                      <td className="px-5 py-4 text-neutral-600">
                        {order.customer}
                      </td>
                      <td className="px-5 py-4 font-medium">
                        {order.amount.toLocaleString()} MMK
                      </td>
                      <td className="px-5 py-4 text-neutral-500">
                        {paymentLabels[order.payment]}
                      </td>
                      <td className="px-5 py-4 text-neutral-500">
                        {deliveryLabel(order.status)}
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-medium ${statusStyles[order.status] || "bg-gray-100 text-gray-600"}`}
                        >
                          {statusLabels[order.status] || order.status}
                        </span>
                      </td>
                    </tr>
                  ))}

                  {!loading && recentOrders.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-5 py-10 text-center text-neutral-500"
                      >
                        {t.dashboard.noRecentOrders}
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>

            <div className="border-t border-neutral-100 px-5 py-4 text-center text-xs text-neutral-400">
              {t.dashboard.showingRecent.replace(
                "{count}",
                String(recentOrders.length),
              )}
            </div>
          </section>

          <footer className="pb-3 text-center text-xs text-neutral-400">
            {t.dashboard.footer}
          </footer>
        </div>
      </main>
    </div>
  );
}
