"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import Sidebar from "@/components/Sidebar";
import { useAuth } from "@/components/auth/AuthProvider";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { ApiError } from "@/lib/api";
import { uiCopy } from "@/lib/bilingual";
import {
  clearFieldError,
  fieldErrorClass,
  parseFieldErrors,
  translateValidationMessage,
} from "@/lib/formErrors";
import {
  countShops,
  createShop,
  deleteShop,
  listShops,
  restoreShop,
} from "@/lib/shops";
import type { ApiShop } from "@/lib/types";
import {
  Search,
  Plus,
  Filter,
  Eye,
  Store,
  StoreIcon,
  Ban,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Phone,
  X,
  MapPin,
  CalendarDays,
  StickyNote,
  Trash2,
  RotateCcw,
} from "lucide-react";

const translations = {
  en: {
    title: "Shops",
    description: "Manage partner shops / OS senders.",
    create: "Add Shop",
    total: "Total Shops",
    active: "Active Shops",
    inactive: "Inactive Shops",
    all: "All Shops",
    search: "Search name or phone...",
    allStatus: "All Status",
    shopId: "Shop ID",
    shop: "Shop",
    phone: "Phone",
    address: "Address",
    status: "Status",
    action: "Action",
    found: "shops found",
    noShops: "No shops found",
    activeLabel: "Active",
    inactiveLabel: "Inactive",
    detail: "Shop Details",
    note: "Note",
    joined: "Created",
    close: "Close",
    showing: "Showing",
    of: "of",
    previous: "Previous",
    next: "Next",
    perPage: "per page",
    createTitle: "Add Shop",
    name: "Name",
    save: "Save Shop",
    cancel: "Cancel",
    nameRequired: "Name is required.",
    creating: "Saving…",
    loading: "Loading…",
    noPhone: "No phone",
    noAddress: "No address",
    noNote: "No note",
    delete: "Delete",
    deleting: "Deleting…",
    deleteConfirm: "Deactivate this shop? It will be hidden from active lists.",
    restore: "Restore",
    restoring: "Restoring…",
    restoreConfirm: "Restore this shop to active lists?",
  },
  my: {
    title: "ဆိုင်များ",
    description: "ပါတနာဆိုင် / OS ပို့သူများကို စီမံရန်",
    create: "ဆိုင်အသစ်",
    total: "ဆိုင်စုစုပေါင်း",
    active: "အသုံးပြုနေသောဆိုင်",
    inactive: "အသုံးမပြုသောဆိုင်",
    all: "ဆိုင်အားလုံး",
    search: "အမည် သို့ ဖုန်းနံပါတ်ရှာရန်...",
    allStatus: "အခြေအနေအားလုံး",
    shopId: "ဆိုင်နံပါတ်",
    shop: "ဆိုင်",
    phone: "ဖုန်း",
    address: "လိပ်စာ",
    status: "အခြေအနေ",
    action: "လုပ်ဆောင်ချက်",
    found: "ခု တွေ့ရှိသည်",
    noShops: "ဆိုင်မတွေ့ပါ",
    activeLabel: "အသုံးပြုနေ",
    inactiveLabel: "အသုံးမပြု",
    detail: "ဆိုင်အချက်အလက်",
    note: "မှတ်ချက်",
    joined: "ဖန်တီးသည့်ရက်",
    close: "ပိတ်ရန်",
    showing: "ပြသနေသည်",
    of: "စုစုပေါင်း",
    previous: "နောက်သို့",
    next: "ရှေ့သို့",
    perPage: "ခု / စာမျက်နှာ",
    createTitle: "ဆိုင်အသစ်",
    name: "အမည်",
    save: "သိမ်းရန်",
    cancel: "ပယ်ဖျက်ရန်",
    nameRequired: "အမည်လိုအပ်သည်။",
    creating: "သိမ်းနေသည်…",
    loading: "ဖွင့်နေသည်…",
    noPhone: "ဖုန်းမရှိပါ",
    noAddress: "လိပ်စာမရှိပါ",
    noNote: "မှတ်ချက်မရှိပါ",
    delete: "ဖျက်ရန်",
    deleting: "ဖျက်နေသည်…",
    deleteConfirm:
      "ဤဆိုင်ကို ပိတ်မလား။ အသုံးပြုနေသောစာရင်းမှ ပျောက်သွားမည်။",
    restore: "ပြန်ဖွင့်ရန်",
    restoring: "ပြန်ဖွင့်နေသည်…",
    restoreConfirm: "ဤဆိုင်ကို အသုံးပြုနေသောစာရင်းသို့ ပြန်ထည့်မလား။",
  },
};

const statusStyles: Record<"Active" | "Inactive", string> = {
  Active: "bg-green-50 text-green-800",
  Inactive: "bg-neutral-100 text-neutral-700",
};

function getErrorMessage(
  error: unknown,
  language: "en" | "my" = "my",
): string {
  const parsed = parseFieldErrors(error, language);
  if (parsed.form) {
    return parsed.form;
  }
  const firstField = Object.values(parsed.fields)[0];
  if (firstField) {
    return firstField;
  }
  if (error instanceof ApiError) {
    return translateValidationMessage(
      error.message || "Request failed.",
      language,
    );
  }
  if (error instanceof Error) {
    return translateValidationMessage(error.message, language);
  }
  return translateValidationMessage("Request failed.", language);
}

function formatMetric(value: number | null | undefined): string {
  if (value == null) {
    return "—";
  }

  return value.toLocaleString();
}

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

function statusToIsActive(status: string): boolean | null {
  if (status === "Active") {
    return true;
  }

  if (status === "Inactive") {
    return false;
  }

  return null;
}

function shopStatus(shop: ApiShop): "Active" | "Inactive" {
  return shop.is_active ? "Active" : "Inactive";
}

export default function ShopsPage() {
  const { language } = useLanguage();
  const { canWrite } = useAuth();
  const t = uiCopy(language, translations);

  const [shops, setShops] = useState<ApiShop[]>([]);
  const [resultCount, setResultCount] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [activeCount, setActiveCount] = useState(0);
  const [inactiveCount, setInactiveCount] = useState(0);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("Active");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);
  const [selectedShop, setSelectedShop] = useState<ApiShop | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [createName, setCreateName] = useState("");
  const [createPhone, setCreatePhone] = useState("");
  const [createAddress, setCreateAddress] = useState("");
  const [createNote, setCreateNote] = useState("");
  const [createError, setCreateError] = useState("");
  const [createFieldErrors, setCreateFieldErrors] = useState<
    Record<string, string>
  >({});
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadToken, setReloadToken] = useState(0);

  function applyStatusFilter(nextStatus: string) {
    setStatus(nextStatus);
    setCurrentPage(1);
  }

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
    const [total, active, inactive] = await Promise.all([
      countShops(),
      countShops({ isActive: true }),
      countShops({ isActive: false }),
    ]);

    setTotalCount(total);
    setActiveCount(active);
    setInactiveCount(inactive);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadSummary() {
      try {
        await loadStats();
      } catch {
        if (!cancelled) {
          // Leave previous summary values; list error handling is separate.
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
        const { shops: rows, meta } = await listShops({
          page: currentPage,
          pageSize,
          search,
          isActive: statusToIsActive(status),
        });

        if (cancelled) {
          return;
        }

        setShops(rows);
        setResultCount(meta.count);

        const pageCount = Math.max(1, Math.ceil(meta.count / pageSize) || 1);
        if (meta.count > 0 && currentPage > pageCount) {
          setCurrentPage(pageCount);
        }
      } catch (err) {
        if (!cancelled) {
          setError(getErrorMessage(err, language));
          setShops([]);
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

  function resetCreateForm() {
    setCreateName("");
    setCreatePhone("");
    setCreateAddress("");
    setCreateNote("");
    setCreateError("");
  }

  function openCreate() {
    resetCreateForm();
    setShowCreate(true);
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

    if (!createName.trim()) {
      setCreateFieldErrors({ name: t.nameRequired });
      setCreateError("");
      return;
    }

    setCreating(true);
    setCreateError("");
    setCreateFieldErrors({});

    try {
      await createShop({
        name: createName,
        phone: createPhone,
        address: createAddress,
        note: createNote,
      });
      setShowCreate(false);
      resetCreateForm();
      setCurrentPage(1);
      setReloadToken((token) => token + 1);
    } catch (err) {
      const parsed = parseFieldErrors(err, language);
      setCreateFieldErrors(parsed.fields);
      setCreateError(parsed.form || "");
    } finally {
      setCreating(false);
    }
  }

  function openShopDetail(shop: ApiShop) {
    setDetailError("");
    setSelectedShop(shop);
  }

  async function handleDeleteShop() {
    if (!selectedShop || deleting || restoring || !selectedShop.is_active) {
      return;
    }

    if (!window.confirm(t.deleteConfirm)) {
      return;
    }

    setDeleting(true);
    setDetailError("");

    try {
      await deleteShop(selectedShop.id);
      setSelectedShop(null);
      applyStatusFilter("Active");
      setReloadToken((token) => token + 1);
    } catch (err) {
      setDetailError(getErrorMessage(err, language));
    } finally {
      setDeleting(false);
    }
  }

  async function handleRestoreShop() {
    if (!selectedShop || deleting || restoring || selectedShop.is_active) {
      return;
    }

    if (!window.confirm(t.restoreConfirm)) {
      return;
    }

    setRestoring(true);
    setDetailError("");

    try {
      await restoreShop(selectedShop.id);
      setSelectedShop(null);
      applyStatusFilter("Active");
      setReloadToken((token) => token + 1);
    } catch (err) {
      setDetailError(getErrorMessage(err, language));
    } finally {
      setRestoring(false);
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

            {canWrite && (
              <button
                type="button"
                onClick={openCreate}
                className="flex items-center gap-2 rounded-xl bg-orange-500 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-orange-600"
              >
                <Plus size={18} />
                {t.create}
              </button>
            )}
          </div>

          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <button
              type="button"
              onClick={() => applyStatusFilter("All")}
              className={`rounded-2xl border bg-white p-5 text-left transition hover:border-orange-300 ${
                status === "All"
                  ? "border-orange-400 ring-1 ring-orange-200"
                  : "border-neutral-200"
              }`}
            >
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-neutral-600">
                  {t.total}
                </p>
                <Store size={20} className="text-orange-500" />
              </div>
              <p className="mt-4 text-2xl font-bold text-neutral-950">
                {formatMetric(totalCount)}
              </p>
            </button>

            <button
              type="button"
              onClick={() => applyStatusFilter("Active")}
              className={`rounded-2xl border bg-white p-5 text-left transition hover:border-green-300 ${
                status === "Active"
                  ? "border-green-500 ring-1 ring-green-200"
                  : "border-neutral-200"
              }`}
            >
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-neutral-600">
                  {t.active}
                </p>
                <StoreIcon size={20} className="text-green-600" />
              </div>
              <p className="mt-4 text-2xl font-bold text-neutral-950">
                {formatMetric(activeCount)}
              </p>
            </button>

            <button
              type="button"
              onClick={() => applyStatusFilter("Inactive")}
              className={`rounded-2xl border bg-white p-5 text-left transition hover:border-neutral-400 ${
                status === "Inactive"
                  ? "border-neutral-500 ring-1 ring-neutral-300"
                  : "border-neutral-200"
              }`}
            >
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-neutral-600">
                  {t.inactive}
                </p>
                <Ban size={20} className="text-neutral-500" />
              </div>
              <p className="mt-4 text-2xl font-bold text-neutral-950">
                {formatMetric(inactiveCount)}
              </p>
            </button>
          </section>

          <section className="w-full overflow-hidden rounded-2xl border border-neutral-200 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-200 p-5">
              <div>
                <h2 className="font-bold text-neutral-950">
                  {status === "Active"
                    ? t.active
                    : status === "Inactive"
                      ? t.inactive
                      : t.all}
                </h2>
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
                    value={status}
                    onChange={(e) => applyStatusFilter(e.target.value)}
                    className="bg-transparent py-2.5 text-sm text-neutral-800 outline-none"
                  >
                    <option value="All">{t.allStatus}</option>
                    <option value="Active">{t.activeLabel}</option>
                    <option value="Inactive">{t.inactiveLabel}</option>
                  </select>

                  <ChevronDown size={14} className="text-neutral-500" />
                </div>
              </div>
            </div>

            <div
              className={`w-full overflow-x-auto ${loading ? "opacity-60" : ""}`}
            >
              <table className="w-full min-w-[900px] text-left text-sm">
                <thead className="bg-neutral-50">
                  <tr className="border-b border-neutral-200">
                    <th className="px-5 py-4 text-xs font-bold uppercase text-neutral-600">
                      {t.shopId}
                    </th>
                    <th className="px-5 py-4 text-xs font-bold uppercase text-neutral-600">
                      {t.shop}
                    </th>
                    <th className="px-5 py-4 text-xs font-bold uppercase text-neutral-600">
                      {t.phone}
                    </th>
                    <th className="px-5 py-4 text-xs font-bold uppercase text-neutral-600">
                      {t.address}
                    </th>
                    <th className="px-5 py-4 text-xs font-bold uppercase text-neutral-600">
                      {t.status}
                    </th>
                    <th className="px-5 py-4 text-center text-xs font-bold uppercase text-neutral-600">
                      {t.action}
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-neutral-100">
                  {shops.map((shop) => {
                    const rowStatus = shopStatus(shop);

                    return (
                      <tr
                        key={shop.id}
                        className="transition hover:bg-orange-50/40"
                      >
                        <td className="whitespace-nowrap px-5 py-5 font-bold text-neutral-950">
                          {shop.id}
                        </td>

                        <td className="px-5 py-5">
                          <p className="font-semibold text-neutral-950">
                            {shop.name}
                          </p>
                          {shop.note ? (
                            <p className="mt-1 line-clamp-1 text-xs text-neutral-500">
                              {shop.note}
                            </p>
                          ) : null}
                        </td>

                        <td className="whitespace-nowrap px-5 py-5 font-medium text-neutral-800">
                          {shop.phone || "—"}
                        </td>

                        <td className="px-5 py-5 text-neutral-800">
                          {shop.address || "—"}
                        </td>

                        <td className="px-5 py-5">
                          <span
                            className={`rounded-full px-3 py-1.5 text-xs font-semibold ${statusStyles[rowStatus]}`}
                          >
                            {rowStatus === "Active"
                              ? t.activeLabel
                              : t.inactiveLabel}
                          </span>
                        </td>

                        <td className="px-5 py-5 text-center">
                          <button
                            type="button"
                            onClick={() => openShopDetail(shop)}
                            aria-label={`View ${shop.name}`}
                            className="rounded-lg p-2 text-neutral-600 transition hover:bg-orange-100 hover:text-orange-700"
                          >
                            <Eye size={18} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}

                  {!loading && shops.length === 0 && (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-5 py-12 text-center text-neutral-500"
                      >
                        <Store
                          size={28}
                          className="mx-auto mb-3 text-neutral-400"
                        />
                        {t.noShops}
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

      {selectedShop && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4"
          onClick={() => {
            if (!deleting) {
              setSelectedShop(null);
            }
          }}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-lg font-bold text-neutral-950">{t.detail}</h2>

              <button
                type="button"
                onClick={() => setSelectedShop(null)}
                disabled={deleting}
                className="rounded-lg p-2 text-neutral-500 hover:bg-neutral-100 disabled:opacity-40"
                aria-label="Close"
              >
                <X size={20} />
              </button>
            </div>

            <div className="mb-5 flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-orange-100 text-lg font-bold text-orange-700">
                {selectedShop.name.charAt(0)}
              </div>

              <div>
                <p className="font-bold text-neutral-950">
                  {selectedShop.name}
                </p>
                <p className="text-sm text-neutral-500">{selectedShop.id}</p>
              </div>
            </div>

            <div className="space-y-4 text-sm">
              <div>
                <p className="mb-1 text-neutral-500">{t.phone}</p>
                <p className="flex items-center gap-2 font-semibold text-neutral-900">
                  <Phone size={15} />
                  {selectedShop.phone || t.noPhone}
                </p>
              </div>

              <div>
                <p className="mb-1 text-neutral-500">{t.address}</p>
                <p className="flex items-center gap-2 font-semibold text-neutral-900">
                  <MapPin size={15} />
                  {selectedShop.address || t.noAddress}
                </p>
              </div>

              <div>
                <p className="mb-1 text-neutral-500">{t.note}</p>
                <p className="flex items-center gap-2 font-semibold text-neutral-900">
                  <StickyNote size={15} />
                  {selectedShop.note || t.noNote}
                </p>
              </div>

              <div>
                <p className="mb-1 text-neutral-500">{t.status}</p>
                <span
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold ${statusStyles[shopStatus(selectedShop)]}`}
                >
                  {selectedShop.is_active ? t.activeLabel : t.inactiveLabel}
                </span>
              </div>

              <div>
                <p className="mb-1 text-neutral-500">{t.joined}</p>
                <p className="flex items-center gap-2 font-semibold text-neutral-900">
                  <CalendarDays size={15} />
                  {formatDisplayDate(selectedShop.created_at)}
                </p>
              </div>
            </div>

            {detailError ? (
              <p className="mt-4 text-sm font-medium text-red-600">{detailError}</p>
            ) : null}

            <div className="mt-6 flex flex-col gap-2 sm:flex-row">
              {canWrite && selectedShop.is_active ? (
                <button
                  type="button"
                  onClick={() => void handleDeleteShop()}
                  disabled={deleting || restoring}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
                >
                  <Trash2 size={16} />
                  {deleting ? t.deleting : t.delete}
                </button>
              ) : null}
              {canWrite && !selectedShop.is_active ? (
                <button
                  type="button"
                  onClick={() => void handleRestoreShop()}
                  disabled={deleting || restoring}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm font-semibold text-green-800 hover:bg-green-100 disabled:opacity-50"
                >
                  <RotateCcw size={16} />
                  {restoring ? t.restoring : t.restore}
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => setSelectedShop(null)}
                disabled={deleting || restoring}
                className="flex-1 rounded-xl bg-neutral-900 px-4 py-3 text-sm font-semibold text-white hover:bg-neutral-800 disabled:opacity-50"
              >
                {t.close}
              </button>
            </div>
          </div>
        </div>
      )}

      {showCreate && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4"
          onClick={closeCreate}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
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
                  {t.name}
                </label>
                <input
                  value={createName}
                  onChange={(e) => {
                    setCreateName(e.target.value);
                    setCreateFieldErrors((prev) => clearFieldError(prev, "name"));
                  }}
                  disabled={creating}
                  className={fieldErrorClass(
                    "w-full rounded-xl border border-neutral-300 px-3 py-2.5 text-sm text-neutral-900 outline-none focus:border-orange-400",
                    Boolean(createFieldErrors.name),
                  )}
                />
                {createFieldErrors.name ? (
                  <p className="mt-1 text-sm text-red-600">{createFieldErrors.name}</p>
                ) : null}
              </div>

              <div>
                <label className="mb-1 block text-sm text-neutral-500">
                  {t.phone}
                </label>
                <input
                  value={createPhone}
                  onChange={(e) => {
                    setCreatePhone(e.target.value);
                    setCreateFieldErrors((prev) => clearFieldError(prev, "phone"));
                  }}
                  disabled={creating}
                  className={fieldErrorClass(
                    "w-full rounded-xl border border-neutral-300 px-3 py-2.5 text-sm text-neutral-900 outline-none focus:border-orange-400",
                    Boolean(createFieldErrors.phone),
                  )}
                />
                {createFieldErrors.phone ? (
                  <p className="mt-1 text-sm text-red-600">{createFieldErrors.phone}</p>
                ) : null}
              </div>

              <div>
                <label className="mb-1 block text-sm text-neutral-500">
                  {t.address}
                </label>
                <input
                  value={createAddress}
                  onChange={(e) => {
                    setCreateAddress(e.target.value);
                    setCreateFieldErrors((prev) => clearFieldError(prev, "address"));
                  }}
                  disabled={creating}
                  className={fieldErrorClass(
                    "w-full rounded-xl border border-neutral-300 px-3 py-2.5 text-sm text-neutral-900 outline-none focus:border-orange-400",
                    Boolean(createFieldErrors.address),
                  )}
                />
                {createFieldErrors.address ? (
                  <p className="mt-1 text-sm text-red-600">{createFieldErrors.address}</p>
                ) : null}
              </div>

              <div>
                <label className="mb-1 block text-sm text-neutral-500">
                  {t.note}
                </label>
                <textarea
                  value={createNote}
                  onChange={(e) => {
                    setCreateNote(e.target.value);
                    setCreateFieldErrors((prev) => clearFieldError(prev, "note"));
                  }}
                  disabled={creating}
                  rows={3}
                  className={fieldErrorClass(
                    "w-full resize-none rounded-xl border border-neutral-300 px-3 py-2.5 text-sm text-neutral-900 outline-none focus:border-orange-400",
                    Boolean(createFieldErrors.note),
                  )}
                />
                {createFieldErrors.note ? (
                  <p className="mt-1 text-sm text-red-600">{createFieldErrors.note}</p>
                ) : null}
              </div>

              {createError ? (
                <p className="text-sm text-red-600">{createError}</p>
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
                  disabled={creating}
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
