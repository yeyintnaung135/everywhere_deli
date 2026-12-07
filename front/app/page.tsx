import {
  LayoutDashboard,
  ShoppingCart,
  Users,
  Wallet,
  Truck,
  RotateCcw,
  BarChart3,
  Settings,
  Search,
  Bell,
  Plus,
  ArrowUpRight,
  ArrowDownRight,
  MoreHorizontal,
  Package,
  Clock,
  CheckCircle2,
  Menu,
} from "lucide-react";

import Link from "next/link";

const navigation = [
  { name: "Dashboard", href: "/", icon: LayoutDashboard, active: true },
  { name: "Orders", href: "/orders", icon: ShoppingCart },
  { name: "Customers", href: "/customers", icon: Users },
  { name: "Payments", href: "/payments", icon: Wallet },
  { name: "Deliveries", href: "/deliveries", icon: Truck },
  { name: "Returns", href: "/returns", icon: RotateCcw },
  { name: "Reports", href: "/reports", icon: BarChart3 },
];

const stats = [
  {
    title: "Total Orders",
    value: "1,284",
    change: "+12.5%",
    positive: true,
    icon: ShoppingCart,
  },
  {
    title: "Pending Orders",
    value: "48",
    change: "-4.2%",
    positive: true,
    icon: Clock,
  },
  {
    title: "Total Revenue",
    value: "8.5M",
    change: "+18.2%",
    positive: true,
    icon: Wallet,
  },
  {
    title: "Outstanding Debt",
    value: "1.2M",
    change: "+5.4%",
    positive: false,
    icon: Package,
  },
];

const orders = [
  {
    id: "#ORD-1024",
    customer: "Aung Aung",
    amount: "125,000",
    payment: "Paid",
    delivery: "Delivered",
    status: "Completed",
  },
  {
    id: "#ORD-1025",
    customer: "Su Su",
    amount: "85,000",
    payment: "Unpaid",
    delivery: "Pending",
    status: "Processing",
  },
  {
    id: "#ORD-1026",
    customer: "Mg Mg",
    amount: "240,000",
    payment: "Paid",
    delivery: "On the way",
    status: "Shipping",
  },
  {
    id: "#ORD-1027",
    customer: "Hla Hla",
    amount: "65,000",
    payment: "Partial",
    delivery: "Pending",
    status: "Pending",
  },
  {
    id: "#ORD-1028",
    customer: "Kyaw Kyaw",
    amount: "150,000",
    payment: "Paid",
    delivery: "Delivered",
    status: "Completed",
  },
];

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    Completed: "bg-green-50 text-green-700",
    Processing: "bg-blue-50 text-blue-700",
    Shipping: "bg-orange-50 text-orange-700",
    Pending: "bg-yellow-50 text-yellow-700",
  };

  return (
    <span
      className={`rounded-full px-3 py-1 text-xs font-medium ${styles[status] || "bg-gray-100 text-gray-600"}`}
    >
      {status}
    </span>
  );
}

export default function DashboardPage() {
  return (
    <div className="min-h-screen bg-[#f8f9fb] text-neutral-900">
      <div className="flex min-h-screen">
        {/* Sidebar */}
        <aside className="hidden w-64 shrink-0 border-r border-neutral-200 bg-white lg:flex lg:flex-col">
          <div className="flex h-20 items-center gap-3 border-b border-neutral-100 px-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-500 text-white">
              <Package size={22} />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight">
                EverywhereDeli
              </h1>
              <p className="text-xs text-neutral-400">Management System</p>
            </div>
          </div>

          <div className="px-4 py-6">
            <p className="mb-3 px-3 text-xs font-semibold uppercase tracking-wider text-neutral-400">
              Menu
            </p>

            <nav className="space-y-1">
              {navigation.map((item) => {
                const Icon = item.icon;

                return (
                  <Link
                    key={item.name}
                    href={item.href}
                    className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition ${
                      item.active
                        ? "bg-orange-50 text-orange-600"
                        : "text-neutral-500 hover:bg-neutral-50 hover:text-neutral-900"
                    }`}
                  >
                    <Icon size={19} />
                    {item.name}
                    {item.active && (
                      <span className="ml-auto h-2 w-2 rounded-full bg-orange-500" />
                    )}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="mt-auto p-4">
            <Link
              href="/settings"
              className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-neutral-500 hover:bg-neutral-50"
            >
              <Settings size={19} />
              Settings
            </Link>
            <div className="mt-4 flex items-center gap-3 rounded-xl border border-neutral-100 p-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-neutral-900 text-sm font-bold text-white">
                AD
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">Administrator</p>
                <p className="text-xs text-neutral-400">Admin Account</p>
              </div>
              <MoreHorizontal className="ml-auto text-neutral-400" size={18} />
            </div>
          </div>
        </aside>

        {/* Main */}
        <main className="min-w-0 flex-1">
          {/* Header */}
          <header className="sticky top-0 z-10 flex h-20 items-center justify-between border-b border-neutral-200 bg-white/90 px-5 backdrop-blur md:px-8">
            <div className="flex items-center gap-3">
              <button className="rounded-lg p-2 text-neutral-500 hover:bg-neutral-100 lg:hidden">
                <Menu size={22} />
              </button>
              <div>
                <h2 className="text-lg font-bold">Dashboard</h2>
                <p className="hidden text-xs text-neutral-400 sm:block">
                  Welcome back, Administrator
                </p>
              </div>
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

              <button className="relative rounded-xl border border-neutral-200 p-2.5 text-neutral-500 hover:bg-neutral-50">
                <Bell size={19} />
                <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-orange-500 ring-2 ring-white" />
              </button>

              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-neutral-900 text-xs font-bold text-white">
                AD
              </div>
            </div>
          </header>

          {/* Content */}
          <div className="space-y-7 p-5 md:p-8">
            {/* Page heading */}
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-bold tracking-tight">Overview</h1>
                <p className="mt-1 text-sm text-neutral-500">
                  Here&apos;s what&apos;s happening with your store today.
                </p>
              </div>

              <button className="flex items-center gap-2 rounded-xl bg-orange-500 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-orange-600">
                <Plus size={18} />
                Create Order
              </button>
            </div>

            {/* Stats */}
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
                        {stat.title === "Total Revenue" ||
                        stat.title === "Outstanding Debt" ? (
                          <span className="ml-1 text-sm font-medium text-neutral-400">
                            MMK
                          </span>
                        ) : null}
                      </h3>

                      <span
                        className={`flex items-center gap-1 text-xs font-semibold ${
                          stat.positive ? "text-green-600" : "text-red-500"
                        }`}
                      >
                        {stat.positive ? (
                          <ArrowUpRight size={15} />
                        ) : (
                          <ArrowDownRight size={15} />
                        )}
                        {stat.change}
                      </span>
                    </div>
                    <p className="mt-2 text-xs text-neutral-400">
                      Compared to last month
                    </p>
                  </div>
                );
              })}
            </section>

            {/* Quick status */}
            <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="flex items-center gap-4 rounded-2xl border border-neutral-200 bg-white p-5">
                <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
                  <ShoppingCart size={22} />
                </div>
                <div>
                  <p className="text-sm text-neutral-500">New Orders</p>
                  <p className="mt-1 text-xl font-bold">24</p>
                </div>
              </div>

              <div className="flex items-center gap-4 rounded-2xl border border-neutral-200 bg-white p-5">
                <div className="rounded-xl bg-orange-50 p-3 text-orange-600">
                  <Truck size={22} />
                </div>
                <div>
                  <p className="text-sm text-neutral-500">Out for Delivery</p>
                  <p className="mt-1 text-xl font-bold">18</p>
                </div>
              </div>

              <div className="flex items-center gap-4 rounded-2xl border border-neutral-200 bg-white p-5">
                <div className="rounded-xl bg-green-50 p-3 text-green-600">
                  <CheckCircle2 size={22} />
                </div>
                <div>
                  <p className="text-sm text-neutral-500">Completed Today</p>
                  <p className="mt-1 text-xl font-bold">36</p>
                </div>
              </div>
            </section>

            {/* Recent Orders */}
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

              <div className="overflow-x-auto">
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
                    {orders.map((order) => (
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
                          {order.amount} MMK
                        </td>
                        <td className="px-5 py-4 text-neutral-500">
                          {order.payment}
                        </td>
                        <td className="px-5 py-4 text-neutral-500">
                          {order.delivery}
                        </td>
                        <td className="px-5 py-4">
                          <StatusBadge status={order.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="border-t border-neutral-100 px-5 py-4 text-center text-xs text-neutral-400">
                Showing 5 recent orders · Demo data
              </div>
            </section>

            <footer className="pb-3 text-center text-xs text-neutral-400">
              © 2026 EverywhereDeli. All rights reserved.
            </footer>
          </div>
        </main>
      </div>
    </div>
  );
}
