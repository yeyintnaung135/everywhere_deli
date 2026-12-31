"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import Sidebar from "@/components/Sidebar";
import SearchableSelect from "@/components/SearchableSelect";
import { useAuth } from "@/components/auth/AuthProvider";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { ApiError } from "@/lib/api";
import {
  clearFieldError,
  fieldErrorClass,
  parseFieldErrors,
  translateValidationMessage,
} from "@/lib/formErrors";
import {
  countCustomers,
  createCustomer,
  listCustomers,
} from "@/lib/customers";
import { uiCopy } from "@/lib/bilingual";
import {
  cityOptions,
  defaultTownshipForCity,
  displayLocationName,
  townshipsForCity,
} from "@/lib/myanmarLocations";
import { DEFAULT_LOCATION, type CustomerRow } from "@/lib/types";
import {
  Search,
  Plus,
  Filter,
  Eye,
  Users,
  UserCheck,
  UserX,
  ShoppingBag,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Phone,
  X,
  Mail,
  MapPin,
  CalendarDays,
} from "lucide-react";

const translations = {
  en: {
    title: "Customers",
    description: "Manage and track your customers.",
    create: "Add Customer",
    total: "Total Customers",
    active: "Active Customers",
    inactive: "Inactive Customers",
    spending: "Total Customer Spending",
    all: "All Customers",
    search: "Search name or phone...",
    allStatus: "All Status",
    customerId: "Customer ID",
    customer: "Customer",
    phone: "Phone",
    orders: "Orders",
    totalSpent: "Total Spent",
    status: "Status",
    action: "Action",
    found: "customers found",
    noCustomers: "No customers found",
    activeLabel: "Active",
    inactiveLabel: "Inactive",
    detail: "Customer Details",
    email: "Email",
    address: "Address",
    city: "City",
    township: "Township",
    searchLocation: "Type to search",
    noLocationMatches: "No matches",
    joined: "Joined Date",
    close: "Close",
    showing: "Showing",
    of: "of",
    previous: "Previous",
    next: "Next",
    perPage: "per page",
    createTitle: "Add Customer",
    name: "Name",
    note: "Note",
    save: "Save Customer",
    cancel: "Cancel",
    nameRequired: "Name is required.",
    phoneRequired: "Phone is required.",
    creating: "Saving…",
    loading: "Loading…",
  },
  my: {
    title: "ဖောက်သည်များ",
    description: "ဖောက်သည်များကို စီမံခန့်ခွဲရန်",
    create: "ဖောက်သည်အသစ်",
    total: "ဖောက်သည်စုစုပေါင်း",
    active: "အသုံးပြုနေသောဖောက်သည်",
    inactive: "အသုံးမပြုသောဖောက်သည်",
    spending: "ဝယ်ယူမှုစုစုပေါင်း",
    all: "ဖောက်သည်အားလုံး",
    search: "အမည် သို့ ဖုန်းနံပါတ်ရှာရန်...",
    allStatus: "အခြေအနေအားလုံး",
    customerId: "ဖောက်သည်နံပါတ်",
    customer: "ဖောက်သည်",
    phone: "ဖုန်း",
    orders: "အော်ဒါ",
    totalSpent: "ဝယ်ယူမှုစုစုပေါင်း",
    status: "အခြေအနေ",
    action: "လုပ်ဆောင်ချက်",
    found: "ဦး တွေ့ရှိသည်",
    noCustomers: "ဖောက်သည်မတွေ့ပါ",
    activeLabel: "အသုံးပြုနေ",
    inactiveLabel: "အသုံးမပြု",
    detail: "ဖောက်သည်အချက်အလက်",
    email: "အီးမေးလ်",
    address: "လိပ်စာ",
    city: "မြို့",
    township: "မြို့နယ်",
    searchLocation: "ရိုက်ရှာရန်",
    noLocationMatches: "မတွေ့ပါ",
    joined: "စာရင်းသွင်းရက်",
    close: "ပိတ်ရန်",
    showing: "ပြသနေသည်",
    of: "စုစုပေါင်း",
    previous: "နောက်သို့",
    next: "ရှေ့သို့",
    perPage: "ခု / စာမျက်နှာ",
    createTitle: "ဖောက်သည်အသစ်",
    name: "အမည်",
    note: "မှတ်ချက်",
    save: "သိမ်းရန်",
    cancel: "ပယ်ဖျက်ရန်",
    nameRequired: "အမည်လိုအပ်သည်။",
    phoneRequired: "ဖုန်းနံပါတ်လိုအပ်သည်။",
    creating: "သိမ်းနေသည်…",
    loading: "ဖွင့်နေသည်…",
  },
};

const statusStyles: Record<string, string> = {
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

function statusToIsActive(status: string): boolean | null {
  if (status === "Active") {
    return true;
  }

  if (status === "Inactive") {
    return false;
  }

  return null;
}

export default function CustomersPage() {
  const { language } = useLanguage();
  const { canWrite } = useAuth();
  const t = uiCopy(language, translations);

  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [resultCount, setResultCount] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [activeCount, setActiveCount] = useState(0);
  const [inactiveCount, setInactiveCount] = useState(0);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerRow | null>(
    null,
  );
  const [showCreate, setShowCreate] = useState(false);
  const [createName, setCreateName] = useState("");
  const [createPhone, setCreatePhone] = useState("");
  const [createAddress, setCreateAddress] = useState("");
  const [createCity, setCreateCity] = useState(DEFAULT_LOCATION);
  const [createTownship, setCreateTownship] = useState(DEFAULT_LOCATION);
  const [createNote, setCreateNote] = useState("");
  const [createError, setCreateError] = useState("");
  const [createFieldErrors, setCreateFieldErrors] = useState<
    Record<string, string>
  >({});
  const [creating, setCreating] = useState(false);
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
    const [total, active, inactive] = await Promise.all([
      countCustomers(),
      countCustomers({ isActive: true }),
      countCustomers({ isActive: false }),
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
        const { customers: rows, meta } = await listCustomers({
          page: currentPage,
          pageSize,
          search,
          isActive: statusToIsActive(status),
        });

        if (cancelled) {
          return;
        }

        setCustomers(rows);
        setResultCount(meta.count);

        const pageCount = Math.max(1, Math.ceil(meta.count / pageSize) || 1);
        if (meta.count > 0 && currentPage > pageCount) {
          setCurrentPage(pageCount);
        }
      } catch (err) {
        if (!cancelled) {
          setError(getErrorMessage(err, language));
          setCustomers([]);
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
    setCreateCity(DEFAULT_LOCATION);
    setCreateTownship(DEFAULT_LOCATION);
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

    const nextErrors: Record<string, string> = {};
    if (!createName.trim()) {
      nextErrors.name = t.nameRequired;
    }
    if (!createPhone.trim()) {
      nextErrors.phone = t.phoneRequired;
    }
    if (Object.keys(nextErrors).length > 0) {
      setCreateFieldErrors(nextErrors);
      setCreateError("");
      return;
    }

    setCreating(true);
    setCreateError("");
    setCreateFieldErrors({});

    try {
      await createCustomer({
        name: createName,
        phone: createPhone,
        address: createAddress,
        city: createCity,
        township: createTownship,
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

          {/* Statistics */}
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-2xl border border-neutral-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-neutral-600">
                  {t.total}
                </p>
                <Users size={20} className="text-orange-500" />
              </div>
              <p className="mt-4 text-2xl font-bold text-neutral-950">
                {formatMetric(totalCount)}
              </p>
            </div>

            <div className="rounded-2xl border border-neutral-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-neutral-600">
                  {t.active}
                </p>
                <UserCheck size={20} className="text-green-600" />
              </div>
              <p className="mt-4 text-2xl font-bold text-neutral-950">
                {formatMetric(activeCount)}
              </p>
            </div>

            <div className="rounded-2xl border border-neutral-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-neutral-600">
                  {t.inactive}
                </p>
                <UserX size={20} className="text-neutral-500" />
              </div>
              <p className="mt-4 text-2xl font-bold text-neutral-950">
                {formatMetric(inactiveCount)}
              </p>
            </div>

            <div className="rounded-2xl border border-neutral-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-neutral-600">
                  {t.spending}
                </p>
                <ShoppingBag size={20} className="text-orange-500" />
              </div>
              <p className="mt-4 text-xl font-bold text-neutral-950">
                —
                <span className="ml-1 text-xs font-semibold text-neutral-500">
                  MMK
                </span>
              </p>
            </div>
          </section>

          {/* Customer Table */}
          <section className="w-full overflow-hidden rounded-2xl border border-neutral-200 bg-white">
            {/* Table Toolbar */}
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
                    value={status}
                    onChange={(e) => {
                      setStatus(e.target.value);
                      setCurrentPage(1);
                    }}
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

            {/* Table */}
            <div
              className={`w-full overflow-x-auto ${loading ? "opacity-60" : ""}`}
            >
              <table className="w-full min-w-[950px] text-left text-sm">
                <thead className="bg-neutral-50">
                  <tr className="border-b border-neutral-200">
                    <th className="px-5 py-4 text-xs font-bold uppercase text-neutral-600">
                      {t.customerId}
                    </th>
                    <th className="px-5 py-4 text-xs font-bold uppercase text-neutral-600">
                      {t.customer}
                    </th>
                    <th className="px-5 py-4 text-xs font-bold uppercase text-neutral-600">
                      {t.phone}
                    </th>
                    <th className="px-5 py-4 text-xs font-bold uppercase text-neutral-600">
                      {t.orders}
                    </th>
                    <th className="px-5 py-4 text-xs font-bold uppercase text-neutral-600">
                      {t.totalSpent}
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
                  {customers.map((customer) => (
                    <tr
                      key={customer.id}
                      className="transition hover:bg-orange-50/40"
                    >
                      <td className="whitespace-nowrap px-5 py-5 font-bold text-neutral-950">
                        {customer.id}
                      </td>

                      <td className="whitespace-nowrap px-5 py-5">
                        <p className="font-semibold text-neutral-950">
                          {customer.name}
                        </p>
                        <p className="mt-1 text-xs text-neutral-500">
                          {customer.email}
                        </p>
                      </td>

                      <td className="whitespace-nowrap px-5 py-5 font-medium text-neutral-800">
                        {customer.phone}
                      </td>

                      <td className="px-5 py-5 font-semibold text-neutral-900">
                        {formatMetric(customer.totalOrders)}
                      </td>

                      <td className="whitespace-nowrap px-5 py-5 font-bold tabular-nums text-neutral-950">
                        {customer.totalSpent == null
                          ? "—"
                          : `${formatMetric(customer.totalSpent)} MMK`}
                      </td>

                      <td className="px-5 py-5">
                        <span
                          className={`rounded-full px-3 py-1.5 text-xs font-semibold ${statusStyles[customer.status]}`}
                        >
                          {customer.status === "Active"
                            ? t.activeLabel
                            : t.inactiveLabel}
                        </span>
                      </td>

                      <td className="px-5 py-5 text-center">
                        <button
                          type="button"
                          onClick={() => setSelectedCustomer(customer)}
                          aria-label={`View ${customer.name}`}
                          className="rounded-lg p-2 text-neutral-600 transition hover:bg-orange-100 hover:text-orange-700"
                        >
                          <Eye size={18} />
                        </button>
                      </td>
                    </tr>
                  ))}

                  {!loading && customers.length === 0 && (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-5 py-12 text-center text-neutral-500"
                      >
                        <Users
                          size={28}
                          className="mx-auto mb-3 text-neutral-400"
                        />
                        {t.noCustomers}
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

      {/* Customer Detail Modal */}
      {selectedCustomer && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4"
          onClick={() => setSelectedCustomer(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-lg font-bold text-neutral-950">{t.detail}</h2>

              <button
                type="button"
                onClick={() => setSelectedCustomer(null)}
                className="rounded-lg p-2 text-neutral-500 hover:bg-neutral-100"
                aria-label="Close"
              >
                <X size={20} />
              </button>
            </div>

            <div className="mb-5 flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-orange-100 text-lg font-bold text-orange-700">
                {selectedCustomer.name.charAt(0)}
              </div>

              <div>
                <p className="font-bold text-neutral-950">
                  {selectedCustomer.name}
                </p>
                <p className="text-sm text-neutral-500">
                  {selectedCustomer.id}
                </p>
              </div>
            </div>

            <div className="space-y-4 text-sm">
              <div>
                <p className="mb-1 text-neutral-500">{t.phone}</p>
                <p className="flex items-center gap-2 font-semibold text-neutral-900">
                  <Phone size={15} />
                  {selectedCustomer.phone}
                </p>
              </div>

              <div>
                <p className="mb-1 text-neutral-500">{t.email}</p>
                <p className="flex items-center gap-2 font-semibold text-neutral-900">
                  <Mail size={15} />
                  {selectedCustomer.email}
                </p>
              </div>

              <div>
                <p className="mb-1 text-neutral-500">{t.address}</p>
                <p className="flex items-center gap-2 font-semibold text-neutral-900">
                  <MapPin size={15} />
                  {selectedCustomer.address}
                </p>
              </div>

              <div>
                <p className="mb-1 text-neutral-500">{t.city}</p>
                <p className="font-semibold text-neutral-900">
                  {displayLocationName(selectedCustomer.city, language)}
                </p>
              </div>

              <div>
                <p className="mb-1 text-neutral-500">{t.township}</p>
                <p className="font-semibold text-neutral-900">
                  {displayLocationName(selectedCustomer.township, language)}
                </p>
              </div>

              <div>
                <p className="mb-1 text-neutral-500">{t.joined}</p>
                <p className="flex items-center gap-2 font-semibold text-neutral-900">
                  <CalendarDays size={15} />
                  {selectedCustomer.joinedDate}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 border-t border-neutral-100 pt-4">
                <div>
                  <p className="text-xs text-neutral-500">{t.orders}</p>
                  <p className="mt-1 font-bold text-neutral-950">
                    {formatMetric(selectedCustomer.totalOrders)}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-neutral-500">{t.totalSpent}</p>
                  <p className="mt-1 font-bold text-neutral-950">
                    {selectedCustomer.totalSpent == null
                      ? "—"
                      : `${formatMetric(selectedCustomer.totalSpent)} MMK`}
                  </p>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setSelectedCustomer(null)}
              className="mt-6 w-full rounded-xl bg-neutral-900 px-4 py-3 text-sm font-semibold text-white hover:bg-neutral-800"
            >
              {t.close}
            </button>
          </div>
        </div>
      )}

      {/* Add Customer Modal */}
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
                  {t.city}
                </label>
                <SearchableSelect
                  value={createCity}
                  options={cityOptions(createCity)}
                  placeholder={t.searchLocation}
                  emptyMessage={t.noLocationMatches}
                  getOptionLabel={(option) => displayLocationName(option, language)}
                  aria-label={t.city}
                  disabled={creating}
                  onChange={(nextCity) => {
                    setCreateCity(nextCity);
                    const nextTownships = townshipsForCity(nextCity);
                    if (!nextTownships.includes(createTownship)) {
                      setCreateTownship(defaultTownshipForCity(nextCity));
                    }
                    setCreateFieldErrors((prev) => clearFieldError(prev, "city"));
                  }}
                  className={fieldErrorClass(
                    "w-full rounded-xl border border-neutral-300 px-3 py-2.5 text-sm text-neutral-900 outline-none focus:border-orange-400",
                    Boolean(createFieldErrors.city),
                  )}
                />
                {createFieldErrors.city ? (
                  <p className="mt-1 text-sm text-red-600">{createFieldErrors.city}</p>
                ) : null}
              </div>

              <div>
                <label className="mb-1 block text-sm text-neutral-500">
                  {t.township}
                </label>
                <SearchableSelect
                  value={createTownship}
                  options={townshipsForCity(createCity, createTownship)}
                  placeholder={t.searchLocation}
                  emptyMessage={t.noLocationMatches}
                  getOptionLabel={(option) => displayLocationName(option, language)}
                  aria-label={t.township}
                  disabled={creating}
                  onChange={(nextTownship) => {
                    setCreateTownship(nextTownship);
                    setCreateFieldErrors((prev) =>
                      clearFieldError(prev, "township"),
                    );
                  }}
                  className={fieldErrorClass(
                    "w-full rounded-xl border border-neutral-300 px-3 py-2.5 text-sm text-neutral-900 outline-none focus:border-orange-400",
                    Boolean(createFieldErrors.township),
                  )}
                />
                {createFieldErrors.township ? (
                  <p className="mt-1 text-sm text-red-600">
                    {createFieldErrors.township}
                  </p>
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
