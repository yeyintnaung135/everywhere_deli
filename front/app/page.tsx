"use client";

import { useEffect, useState } from "react";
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
} from "lucide-react";

import Sidebar from "@/components/Sidebar";
import { useAuth } from "@/components/auth/AuthProvider";
import { countDeliveries } from "@/lib/deliveries";
import { countOrders, listOrders } from "@/lib/orders";
import {
  displayInitials,
  displayName,
  type OrderRow,
} from "@/lib/types";

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    Completed: "bg-green-50 text-green-700",
    Processing: "bg-blue-50 text-blue-700",
    Shipping: "bg-orange-50 text-orange-700",
    Pending: "bg-yellow-50 text-yellow-700",
    Cancelled: "bg-red-50 text-red-700",
  };

  return (
    <span
      className={`rounded-full px-3 py-1 text-xs font-medium ${styles[status] || "bg-gray-100 text-gray-600"}`}
    >
      {status}
    </span>
  );
}

function formatCount(value: number | null): string {
  if (value == null) {
    return "—";
  }

  return value.toLocaleString();
}

export default function DashboardPage() {
  const { user, canWrite } = useAuth();
  const [totalOrders, setTotalOrders] = useState<number | null>(null);
  const [pendingOrders, setPendingOrders] = useState<number | null>(null);
  const [shippingOrders, setShippingOrders] = useState<number | null>(null);
  const [completedOrders, setCompletedOrders] = useState<number | null>(null);
  const [outForDelivery, setOutForDelivery] = useState<number | null>(null);
  const [recentOrders, setRecentOrders] = useState<OrderRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError("");

      try {
        const [
          total,
          pending,
          shipping,
          completed,
          inTransit,
          recent,
        ] = await Promise.all([
          countOrders(),
          countOrders({ status: "pending" }),
          countOrders({ status: "shipping" }),
          countOrders({ status: "completed" }),
          countDeliveries({ status: "in_transit" }),
          listOrders({ page: 1, pageSize: 5 }),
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
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load dashboard.",
          );
          setRecentOrders([]);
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
  }, []);

  const welcomeName = user ? displayName(user) : "Administrator";
  const initials = user ? displayInitials(user) : "AD";

  const stats = [
    {
      title: "Total Orders",
      value: formatCount(totalOrders),
      icon: ShoppingCart,
      showMmk: false,
    },
    {
      title: "Pending Orders",
      value: formatCount(pendingOrders),
      icon: Clock,
      showMmk: false,
    },
    {
      title: "Total Revenue",
      value: "—",
      icon: Wallet,
      showMmk: true,
    },
    {
      title: "Outstanding Debt",
      value: "—",
      icon: Package,
      showMmk: true,
    },
  ];

  return (
    <div className="flex min-h-screen w-full bg-[#f8f9fb] text-neutral-900">
      <Sidebar />

      <main className="min-h-screen min-w-0 flex-1 pt-16 lg:pt-0">
        <header className="sticky top-0 z-10 flex h-20 items-center justify-between border-b border-neutral-200 bg-white/90 px-5 backdrop-blur md:px-8">
          <div>
            <h2 className="text-lg font-bold">Dashboard</h2>
            <p className="hidden text-xs text-neutral-400 sm:block">
              Welcome back, {welcomeName}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-2 rounded-xl border border-neutral-200 px-3 py-2 md:flex">
              <Search size={17} className="text-neutral-400" />
              <input
                placeholder="Search anything..."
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
            <div>
              <h1 className="text-2xl font-bold tracking-tight">Overview</h1>
              <p className="mt-1 text-sm text-neutral-500">
                Here&apos;s what&apos;s happening with your store today.
              </p>
              {error ? (
                <p className="mt-1 text-xs text-neutral-600">{error}</p>
              ) : null}
            </div>

            {canWrite ? (
              <Link
                href="/orders"
                className="flex items-center gap-2 rounded-xl bg-orange-500 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-orange-600"
              >
                <Plus size={18} />
                Create Order
              </Link>
            ) : null}
          </div>

          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {stats.map((stat) => {
              const Icon = stat.icon;

              return (
                <div
                  key={stat.title}
                  className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm"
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
                </div>
              );
            })}
          </section>

          <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="flex items-center gap-4 rounded-2xl border border-neutral-200 bg-white p-5">
              <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
                <ShoppingCart size={22} />
              </div>
              <div>
                <p className="text-sm text-neutral-500">New Orders</p>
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
                <p className="text-sm text-neutral-500">Out for Delivery</p>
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
                <p className="text-sm text-neutral-500">Completed Today</p>
                <p className="mt-1 text-xl font-bold">
                  {formatCount(completedOrders)}
                </p>
              </div>
            </div>
          </section>

          <section className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 p-5">
              <div>
                <h3 className="font-bold">Recent Orders</h3>
                <p className="mt-1 text-xs text-neutral-400">
                  Latest order activities
                </p>
              </div>

              <Link
                href="/orders"
                className="text-sm font-semibold text-orange-600 hover:text-orange-700"
              >
                View all
              </Link>
            </div>

            <div className={`overflow-x-auto ${loading ? "opacity-60" : ""}`}>
              <table className="w-full min-w-[750px] text-left text-sm">
                <thead className="bg-neutral-50 text-xs uppercase tracking-wide text-neutral-400">
                  <tr>
                    <th className="px-5 py-4 font-semibold">Order ID</th>
                    <th className="px-5 py-4 font-semibold">Customer</th>
                    <th className="px-5 py-4 font-semibold">Amount</th>
                    <th className="px-5 py-4 font-semibold">Payment</th>
                    <th className="px-5 py-4 font-semibold">Delivery</th>
                    <th className="px-5 py-4 font-semibold">Status</th>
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
                        {order.payment}
                      </td>
                      <td className="px-5 py-4 text-neutral-500">
                        {order.status === "Shipping"
                          ? "On the way"
                          : order.status === "Completed"
                            ? "Delivered"
                            : "—"}
                      </td>
                      <td className="px-5 py-4">
                        <StatusBadge status={order.status} />
                      </td>
                    </tr>
                  ))}

                  {!loading && recentOrders.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-5 py-10 text-center text-neutral-500"
                      >
                        No recent orders
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>

            <div className="border-t border-neutral-100 px-5 py-4 text-center text-xs text-neutral-400">
              Showing {recentOrders.length} recent orders
            </div>
          </section>

          <footer className="pb-3 text-center text-xs text-neutral-400">
            © 2026 Hopohdepoh Delivery. All rights reserved.
          </footer>
        </div>
      </main>
    </div>
  );
}
