"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  ShoppingCart,
  Users,
  Store,
  Package,
  Wallet,
  Shield,
  Languages,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import Image from "next/image";

import { useAuth } from "@/components/auth/AuthProvider";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import InstallAppButton from "@/components/pwa/InstallAppButton";
import { bilingualText, uiCopy } from "@/lib/bilingual";
import { navHrefWithStoredDateRange } from "@/lib/dateRange";

const navigation = [
  { key: "dashboard", href: "/", icon: LayoutDashboard },
  { key: "orders", href: "/orders", icon: ShoppingCart },
  { key: "customers", href: "/customers", icon: Users },
  { key: "shops", href: "/shops", icon: Store },
  { key: "products", href: "/products", icon: Package },
  { key: "payments", href: "/payments", icon: Wallet },
  { key: "users", href: "/users", icon: Shield },
] as const;

export default function Sidebar() {
  const pathname = usePathname();
  const { language, setLanguage, t } = useLanguage();
  const { logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    if (loggingOut) {
      return;
    }

    setLoggingOut(true);
    setMobileOpen(false);

    try {
      await logout();
    } finally {
      setLoggingOut(false);
    }
  }

  const navigationLabels = {
    dashboard: t.common.dashboard,
    orders: t.common.orders,
    customers: t.common.customers,
    shops: t.common.shops,
    products: t.common.products,
    payments: t.common.payments,
    users: t.common.users,
  };

  return (
    <>
      {/* Mobile Header */}
      <header className="fixed inset-x-0 top-0 z-40 flex h-16 items-center justify-between border-b border-neutral-200 bg-white px-4 lg:hidden">
        <div className="flex items-center gap-2">
          <Image
            src="/icons/icon-192.png"
            alt="Hopohdepoh Delivery"
            width={36}
            height={36}
            className="h-9 w-9 rounded-lg object-cover"
            priority
          />
          <span className="font-bold text-neutral-950">Hopohdepoh Delivery</span>
        </div>

        <button
          onClick={() => setMobileOpen(true)}
          aria-label="Open menu"
          className="rounded-lg p-2 text-neutral-700 hover:bg-neutral-100"
        >
          <Menu size={24} />
        </button>
      </header>

      {/* Mobile Overlay */}
      {mobileOpen && (
        <button
          aria-label="Close menu"
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-neutral-200 bg-white transition-transform duration-300 lg:sticky lg:top-0 lg:z-30 lg:h-screen lg:w-64 lg:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Brand */}
        <div className="flex h-20 shrink-0 items-center justify-between border-b border-neutral-100 px-6">
          <div className="flex items-center gap-3">
            <Image
              src="/icons/icon-192.png"
              alt="Hopohdepoh Delivery"
              width={40}
              height={40}
              className="h-10 w-10 rounded-xl object-cover"
              priority
            />
            <div>
              <h1 className="text-lg font-bold text-neutral-950">
                Hopohdepoh Delivery
              </h1>
              <p className="text-xs text-neutral-500">Management System</p>
            </div>
          </div>

          <button
            onClick={() => setMobileOpen(false)}
            aria-label="Close menu"
            className="rounded-lg p-2 text-neutral-500 hover:bg-neutral-100 lg:hidden"
          >
            <X size={20} />
          </button>
        </div>

        {/* Navigation */}
        <div className="flex-1 overflow-y-auto px-4 py-6">
          <p className="mb-3 px-3 text-xs font-semibold uppercase tracking-wider text-neutral-400">
            {uiCopy(language, { en: "Menu", my: "မီနူး" })}
          </p>

          <nav className="space-y-1">
            {navigation.map((item) => {
              const Icon = item.icon;
              const active =
                pathname === item.href ||
                (item.href !== "/" && pathname.startsWith(`${item.href}/`));
              const href = navHrefWithStoredDateRange(item.href);

              return (
                <Link
                  key={item.href}
                  href={href}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition ${
                    active
                      ? "bg-orange-50 text-orange-700"
                      : "text-neutral-700 hover:bg-neutral-50"
                  }`}
                >
                  <Icon size={19} />
                  <span>{navigationLabels[item.key]}</span>

                  {active && (
                    <span className="ml-auto h-2 w-2 rounded-full bg-orange-500" />
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Bottom */}
        <div className="shrink-0 space-y-3 border-t border-neutral-100 p-4">
          <div className="rounded-xl border border-neutral-200 p-3">
            <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-neutral-600">
              <Languages size={16} />
              {uiCopy(language, { en: "Language", my: "ဘာသာစကား" })}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setLanguage("en")}
                className={`rounded-lg px-2 py-2 text-xs font-semibold ${
                  language === "en"
                    ? "bg-orange-500 text-white"
                    : "bg-neutral-100 text-neutral-700"
                }`}
              >
                English
              </button>

              <button
                onClick={() => setLanguage("my")}
                className={`rounded-lg px-2 py-2 text-xs font-semibold ${
                  language === "my"
                    ? "bg-orange-500 text-white"
                    : "bg-neutral-100 text-neutral-700"
                }`}
              >
                မြန်မာ
              </button>
            </div>
          </div>

          <InstallAppButton />

          <button
            type="button"
            onClick={() => void handleLogout()}
            disabled={loggingOut}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-neutral-700 hover:bg-neutral-50 disabled:opacity-40"
          >
            <LogOut size={19} />
            {loggingOut
              ? language === "en"
                ? "Logging out…"
                : bilingualText("ထွက်နေသည်…", "Logging out…")
              : t.common.logout}
          </button>
        </div>
      </aside>
    </>
  );
}
