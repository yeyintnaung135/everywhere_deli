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

type Customer = {
  id: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  totalOrders: number;
  totalSpent: number;
  status: "Active" | "Inactive";
  joinedDate: string;
};

const initialCustomers: Customer[] = [
  {
    id: "CUS-1001",
    name: "Aung Aung",
    phone: "09 123456789",
    email: "aung@example.com",
    address: "Yangon, Myanmar",
    totalOrders: 24,
    totalSpent: 1250000,
    status: "Active",
    joinedDate: "Dec 01, 2026",
  },
  {
    id: "CUS-1002",
    name: "Su Su",
    phone: "09 987654321",
    email: "susu@example.com",
    address: "Mandalay, Myanmar",
    totalOrders: 12,
    totalSpent: 680000,
    status: "Active",
    joinedDate: "Nov 28, 2026",
  },
  {
    id: "CUS-1003",
    name: "Mg Mg",
    phone: "09 456789123",
    email: "mgmg@example.com",
    address: "Bago, Myanmar",
    totalOrders: 8,
    totalSpent: 420000,
    status: "Inactive",
    joinedDate: "Nov 20, 2026",
  },
  {
    id: "CUS-1004",
    name: "Hla Hla",
    phone: "09 789123456",
    email: "hlahla@example.com",
    address: "Yangon, Myanmar",
    totalOrders: 31,
    totalSpent: 2100000,
    status: "Active",
    joinedDate: "Nov 15, 2026",
  },
  {
    id: "CUS-1005",
    name: "Kyaw Kyaw",
    phone: "09 321654987",
    email: "kyaw@example.com",
    address: "Naypyidaw, Myanmar",
    totalOrders: 3,
    totalSpent: 150000,
    status: "Inactive",
    joinedDate: "Nov 10, 2026",
  },
  {
    id: "CUS-1006",
    name: "Mya Mya",
    phone: "09 222333444",
    email: "mya@example.com",
    address: "Yangon, Myanmar",
    totalOrders: 17,
    totalSpent: 890000,
    status: "Active",
    joinedDate: "Nov 08, 2026",
  },
  {
    id: "CUS-1007",
    name: "Ko Ko",
    phone: "09 444555666",
    email: "koko@example.com",
    address: "Mandalay, Myanmar",
    totalOrders: 6,
    totalSpent: 310000,
    status: "Active",
    joinedDate: "Nov 05, 2026",
  },
  {
    id: "CUS-1008",
    name: "Thiri",
    phone: "09 777888999",
    email: "thiri@example.com",
    address: "Bago, Myanmar",
    totalOrders: 2,
    totalSpent: 95000,
    status: "Inactive",
    joinedDate: "Nov 02, 2026",
  },
  {
    id: "CUS-1009",
    name: "Nay Nay",
    phone: "09 111222333",
    email: "nay@example.com",
    address: "Yangon, Myanmar",
    totalOrders: 19,
    totalSpent: 1100000,
    status: "Active",
    joinedDate: "Oct 29, 2026",
  },
  {
    id: "CUS-1010",
    name: "Zaw Zaw",
    phone: "09 555666777",
    email: "zaw@example.com",
    address: "Mandalay, Myanmar",
    totalOrders: 4,
    totalSpent: 220000,
    status: "Active",
    joinedDate: "Oct 25, 2026",
  },
  {
    id: "CUS-1011",
    name: "Ei Ei",
    phone: "09 888999000",
    email: "ei@example.com",
    address: "Yangon, Myanmar",
    totalOrders: 14,
    totalSpent: 750000,
    status: "Active",
    joinedDate: "Oct 20, 2026",
  },
  {
    id: "CUS-1012",
    name: "Min Min",
    phone: "09 333444555",
    email: "min@example.com",
    address: "Naypyidaw, Myanmar",
    totalOrders: 1,
    totalSpent: 45000,
    status: "Inactive",
    joinedDate: "Oct 15, 2026",
  },
];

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
    joined: "Joined Date",
    close: "Close",
    showing: "Showing",
    of: "of",
    previous: "Previous",
    next: "Next",
    perPage: "per page",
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
    joined: "စာရင်းသွင်းရက်",
    close: "ပိတ်ရန်",
    showing: "ပြသနေသည်",
    of: "စုစုပေါင်း",
    previous: "နောက်သို့",
    next: "ရှေ့သို့",
    perPage: "ခု / စာမျက်နှာ",
  },
};

const statusStyles: Record<string, string> = {
  Active: "bg-green-50 text-green-800",
  Inactive: "bg-neutral-100 text-neutral-700",
};

export default function CustomersPage() {
  const { language } = useLanguage();
  const t = translations[language];

  const [customers] = useState(initialCustomers);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(
    null,
  );

  const filteredCustomers = useMemo(() => {
    return customers.filter((customer) => {
      const query = search.toLowerCase();

      const matchesSearch =
        customer.name.toLowerCase().includes(query) ||
        customer.phone.includes(search) ||
        customer.id.toLowerCase().includes(query);

      const matchesStatus = status === "All" || customer.status === status;

      return matchesSearch && matchesStatus;
    });
  }, [customers, search, status]);

  const totalSpent = customers.reduce(
    (sum, customer) => sum + customer.totalSpent,
    0,
  );

  const activeCount = customers.filter(
    (customer) => customer.status === "Active",
  ).length;

  const totalPages = Math.ceil(filteredCustomers.length / pageSize);

  const paginatedCustomers = filteredCustomers.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );

  const startItem =
    filteredCustomers.length === 0 ? 0 : (currentPage - 1) * pageSize + 1;

  const endItem = Math.min(currentPage * pageSize, filteredCustomers.length);

  const formatMoney = (amount: number) => amount.toLocaleString();

  const getPageNumbers = () => {
    const pages: number[] = [];
    const maxVisible = 5;

    let start = Math.max(1, currentPage - 2);
    let end = Math.min(totalPages, start + maxVisible - 1);

    start = Math.max(1, end - maxVisible + 1);

    for (let page = start; page <= end; page++) {
      pages.push(page);
    }

    return pages;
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
                  {language === "en" ? "Dashboard" : "ပင်မစာမျက်နှာ"}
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
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-2xl border border-neutral-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-neutral-600">
                  {t.total}
                </p>
                <Users size={20} className="text-orange-500" />
              </div>
              <p className="mt-4 text-2xl font-bold text-neutral-950">
                {customers.length}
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
                {activeCount}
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
                {customers.length - activeCount}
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
                {formatMoney(totalSpent)}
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
                  {filteredCustomers.length} {t.found}
                </p>
              </div>

              <div className="flex flex-wrap gap-3">
                <div className="flex items-center gap-2 rounded-xl border border-neutral-300 px-3 py-2.5">
                  <Search size={17} className="text-neutral-500" />

                  <input
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setCurrentPage(1);
                    }}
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
            <div className="w-full overflow-x-auto">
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
                  {paginatedCustomers.map((customer) => (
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
                        {customer.totalOrders}
                      </td>

                      <td className="whitespace-nowrap px-5 py-5 font-bold tabular-nums text-neutral-950">
                        {formatMoney(customer.totalSpent)} MMK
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
                          onClick={() => setSelectedCustomer(customer)}
                          aria-label={`View ${customer.name}`}
                          className="rounded-lg p-2 text-neutral-600 transition hover:bg-orange-100 hover:text-orange-700"
                        >
                          <Eye size={18} />
                        </button>
                      </td>
                    </tr>
                  ))}

                  {filteredCustomers.length === 0 && (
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
                    {filteredCustomers.length}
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
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage((page) => page - 1)}
                  className="flex items-center gap-1 rounded-lg border border-neutral-200 px-3 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronLeft size={16} />
                  <span className="hidden sm:inline">{t.previous}</span>
                </button>

                {getPageNumbers().map((page) => (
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
                    {selectedCustomer.totalOrders}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-neutral-500">{t.totalSpent}</p>
                  <p className="mt-1 font-bold text-neutral-950">
                    {formatMoney(selectedCustomer.totalSpent)} MMK
                  </p>
                </div>
              </div>
            </div>

            <button
              onClick={() => setSelectedCustomer(null)}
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
