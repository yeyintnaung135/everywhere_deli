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
  countProducts,
  createProduct,
  deleteProduct,
  listProducts,
  updateProduct,
} from "@/lib/products";
import type { ApiProduct } from "@/lib/types";
import {
  Search,
  Plus,
  Filter,
  Eye,
  Package,
  PackageCheck,
  PackageX,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  X,
  CalendarDays,
  Tag,
} from "lucide-react";

const translations = {
  en: {
    title: "Products",
    description: "Manage your product catalog.",
    create: "Add Product",
    total: "Total Products",
    active: "Active Products",
    inactive: "Inactive Products",
    all: "All Products",
    search: "Search name or SKU...",
    allStatus: "All Status",
    productId: "Product ID",
    product: "Product",
    sku: "SKU",
    price: "Price",
    status: "Status",
    action: "Action",
    found: "products found",
    noProducts: "No products found",
    activeLabel: "Active",
    inactiveLabel: "Inactive",
    detail: "Product Details",
    descriptionLabel: "Description",
    created: "Created",
    close: "Close",
    showing: "Showing",
    of: "of",
    previous: "Previous",
    next: "Next",
    perPage: "per page",
    createTitle: "Add Product",
    editTitle: "Edit Product",
    name: "Name",
    save: "Save Product",
    saveChanges: "Save Changes",
    cancel: "Cancel",
    edit: "Edit",
    deactivate: "Deactivate",
    activate: "Activate",
    delete: "Delete",
    nameRequired: "Name is required.",
    skuRequired: "SKU is required.",
    priceRequired: "Price is required.",
    priceInvalid: "Price must be greater than zero.",
    creating: "Saving…",
    saving: "Saving…",
    deleting: "Deleting…",
    loading: "Loading…",
    noDescription: "No description",
    deleteInUse:
      "This product is in use by orders. Deactivate it instead of deleting.",
  },
  my: {
    title: "ကုန်ပစ္စည်းများ",
    description: "ကုန်ပစ္စည်းစာရင်းကို စီမံခန့်ခွဲရန်",
    create: "ကုန်ပစ္စည်းအသစ်",
    total: "ကုန်ပစ္စည်းစုစုပေါင်း",
    active: "အသုံးပြုနေသောကုန်ပစ္စည်း",
    inactive: "အသုံးမပြုသောကုန်ပစ္စည်း",
    all: "ကုန်ပစ္စည်းအားလုံး",
    search: "အမည် သို့ SKU ရှာရန်...",
    allStatus: "အခြေအနေအားလုံး",
    productId: "ကုန်ပစ္စည်းနံပါတ်",
    product: "ကုန်ပစ္စည်း",
    sku: "SKU",
    price: "ဈေးနှုန်း",
    status: "အခြေအနေ",
    action: "လုပ်ဆောင်ချက်",
    found: "ခု တွေ့ရှိသည်",
    noProducts: "ကုန်ပစ္စည်းမတွေ့ပါ",
    activeLabel: "အသုံးပြုနေ",
    inactiveLabel: "အသုံးမပြု",
    detail: "ကုန်ပစ္စည်းအချက်အလက်",
    descriptionLabel: "ဖော်ပြချက်",
    created: "ဖန်တီးသည့်ရက်",
    close: "ပိတ်ရန်",
    showing: "ပြသနေသည်",
    of: "စုစုပေါင်း",
    previous: "နောက်သို့",
    next: "ရှေ့သို့",
    perPage: "ခု / စာမျက်နှာ",
    createTitle: "ကုန်ပစ္စည်းအသစ်",
    editTitle: "ကုန်ပစ္စည်းပြင်ဆင်ရန်",
    name: "အမည်",
    save: "သိမ်းရန်",
    saveChanges: "ပြင်ဆင်ချက်သိမ်းရန်",
    cancel: "ပယ်ဖျက်ရန်",
    edit: "ပြင်ဆင်ရန်",
    deactivate: "အသုံးမပြုရန်",
    activate: "အသုံးပြုရန်",
    delete: "ဖျက်ရန်",
    nameRequired: "အမည်လိုအပ်သည်။",
    skuRequired: "SKU လိုအပ်သည်။",
    priceRequired: "ဈေးနှုန်းလိုအပ်သည်။",
    priceInvalid: "ဈေးနှုန်းသည် သုညထက် ကြီးရမည်။",
    creating: "သိမ်းနေသည်…",
    saving: "သိမ်းနေသည်…",
    deleting: "ဖျက်နေသည်…",
    loading: "ဖွင့်နေသည်…",
    noDescription: "ဖော်ပြချက်မရှိပါ",
    deleteInUse:
      "ဤကုန်ပစ္စည်းကို အော်ဒါများတွင် အသုံးပြုထားသည်။ ဖျက်မည့်အစား ပိတ်ပါ။",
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

function formatPrice(price: string): string {
  const amount = Number(price);

  if (Number.isNaN(amount)) {
    return "—";
  }

  return `${amount.toLocaleString()} MMK`;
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

function productStatus(product: ApiProduct): "Active" | "Inactive" {
  return product.is_active ? "Active" : "Inactive";
}

type ProductFormState = {
  name: string;
  sku: string;
  price: string;
  description: string;
  is_active: boolean;
};

const emptyForm: ProductFormState = {
  name: "",
  sku: "",
  price: "",
  description: "",
  is_active: true,
};

function formFromProduct(product: ApiProduct): ProductFormState {
  return {
    name: product.name,
    sku: product.sku,
    price: product.price,
    description: product.description ?? "",
    is_active: product.is_active,
  };
}

function validateProductForm(
  form: ProductFormState,
  t: (typeof translations)["en"],
): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!form.name.trim()) {
    errors.name = t.nameRequired;
  }
  if (!form.sku.trim()) {
    errors.sku = t.skuRequired;
  }
  if (!form.price.trim()) {
    errors.price = t.priceRequired;
  } else {
    const price = Number(form.price);
    if (Number.isNaN(price) || price <= 0) {
      errors.price = t.priceInvalid;
    }
  }
  return errors;
}

export default function ProductsPage() {
  const { language } = useLanguage();
  const { canWrite } = useAuth();
  const t = uiCopy(language, translations);

  const [products, setProducts] = useState<ApiProduct[]>([]);
  const [resultCount, setResultCount] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [activeCount, setActiveCount] = useState(0);
  const [inactiveCount, setInactiveCount] = useState(0);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);
  const [selectedProduct, setSelectedProduct] = useState<ApiProduct | null>(
    null,
  );
  const [editing, setEditing] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState<ProductFormState>(emptyForm);
  const [editForm, setEditForm] = useState<ProductFormState>(emptyForm);
  const [createError, setCreateError] = useState("");
  const [createFieldErrors, setCreateFieldErrors] = useState<
    Record<string, string>
  >({});
  const [editFieldErrors, setEditFieldErrors] = useState<
    Record<string, string>
  >({});
  const [detailError, setDetailError] = useState("");
  const [creating, setCreating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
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
      countProducts(),
      countProducts({ isActive: true }),
      countProducts({ isActive: false }),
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
        const { products: rows, meta } = await listProducts({
          page: currentPage,
          pageSize,
          search,
          isActive: statusToIsActive(status),
        });

        if (cancelled) {
          return;
        }

        setProducts(rows);
        setResultCount(meta.count);

        const pageCount = Math.max(1, Math.ceil(meta.count / pageSize) || 1);
        if (meta.count > 0 && currentPage > pageCount) {
          setCurrentPage(pageCount);
        }
      } catch (err) {
        if (!cancelled) {
          setError(getErrorMessage(err, language));
          setProducts([]);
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

  function openCreate() {
    setCreateForm(emptyForm);
    setCreateError("");
    setShowCreate(true);
  }

  function closeCreate() {
    if (creating) {
      return;
    }

    setShowCreate(false);
    setCreateForm(emptyForm);
    setCreateError("");
  }

  function openDetail(product: ApiProduct) {
    setSelectedProduct(product);
    setEditForm(formFromProduct(product));
    setEditing(false);
    setDetailError("");
  }

  function closeDetail() {
    if (saving || deleting) {
      return;
    }

    setSelectedProduct(null);
    setEditing(false);
    setDetailError("");
  }

  async function handleCreate(event: FormEvent) {
    event.preventDefault();

    const validationErrors = validateProductForm(createForm, t);
    if (Object.keys(validationErrors).length > 0) {
      setCreateFieldErrors(validationErrors);
      setCreateError("");
      return;
    }

    setCreating(true);
    setCreateError("");
    setCreateFieldErrors({});

    try {
      await createProduct({
        name: createForm.name,
        sku: createForm.sku,
        price: createForm.price,
        description: createForm.description,
        is_active: createForm.is_active,
      });
      setShowCreate(false);
      setCreateForm(emptyForm);
      setCreateFieldErrors({});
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

  async function handleSaveEdit(event: FormEvent) {
    event.preventDefault();

    if (!selectedProduct) {
      return;
    }

    const validationErrors = validateProductForm(editForm, t);
    if (Object.keys(validationErrors).length > 0) {
      setEditFieldErrors(validationErrors);
      setDetailError("");
      return;
    }

    setSaving(true);
    setDetailError("");
    setEditFieldErrors({});

    try {
      const updated = await updateProduct(selectedProduct.id, {
        name: editForm.name,
        sku: editForm.sku,
        price: editForm.price,
        description: editForm.description,
        is_active: editForm.is_active,
      });
      setSelectedProduct(updated);
      setEditForm(formFromProduct(updated));
      setEditing(false);
      setReloadToken((token) => token + 1);
    } catch (err) {
      const parsed = parseFieldErrors(err, language);
      setEditFieldErrors(parsed.fields);
      setDetailError(parsed.form || "");
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleActive() {
    if (!selectedProduct) {
      return;
    }

    setSaving(true);
    setDetailError("");

    try {
      const updated = await updateProduct(selectedProduct.id, {
        is_active: !selectedProduct.is_active,
      });
      setSelectedProduct(updated);
      setEditForm(formFromProduct(updated));
      setReloadToken((token) => token + 1);
    } catch (err) {
      setDetailError(getErrorMessage(err, language));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!selectedProduct) {
      return;
    }

    setDeleting(true);
    setDetailError("");

    try {
      await deleteProduct(selectedProduct.id);
      setSelectedProduct(null);
      setEditing(false);
      setReloadToken((token) => token + 1);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setDetailError(t.deleteInUse);
      } else {
        setDetailError(getErrorMessage(err, language));
      }
    } finally {
      setDeleting(false);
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
            <div className="rounded-2xl border border-neutral-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-neutral-600">
                  {t.total}
                </p>
                <Package size={20} className="text-orange-500" />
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
                <PackageCheck size={20} className="text-green-600" />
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
                <PackageX size={20} className="text-neutral-500" />
              </div>
              <p className="mt-4 text-2xl font-bold text-neutral-950">
                {formatMetric(inactiveCount)}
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

            <div
              className={`w-full overflow-x-auto ${loading ? "opacity-60" : ""}`}
            >
              <table className="w-full min-w-[900px] text-left text-sm">
                <thead className="bg-neutral-50">
                  <tr className="border-b border-neutral-200">
                    <th className="px-5 py-4 text-xs font-bold uppercase text-neutral-600">
                      {t.productId}
                    </th>
                    <th className="px-5 py-4 text-xs font-bold uppercase text-neutral-600">
                      {t.product}
                    </th>
                    <th className="px-5 py-4 text-xs font-bold uppercase text-neutral-600">
                      {t.sku}
                    </th>
                    <th className="px-5 py-4 text-xs font-bold uppercase text-neutral-600">
                      {t.price}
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
                  {products.map((product) => {
                    const rowStatus = productStatus(product);

                    return (
                      <tr
                        key={product.id}
                        className="transition hover:bg-orange-50/40"
                      >
                        <td className="whitespace-nowrap px-5 py-5 font-bold text-neutral-950">
                          {product.id}
                        </td>

                        <td className="px-5 py-5">
                          <p className="font-semibold text-neutral-950">
                            {product.name}
                          </p>
                          {product.description ? (
                            <p className="mt-1 line-clamp-1 text-xs text-neutral-500">
                              {product.description}
                            </p>
                          ) : null}
                        </td>

                        <td className="whitespace-nowrap px-5 py-5 font-medium text-neutral-800">
                          {product.sku}
                        </td>

                        <td className="whitespace-nowrap px-5 py-5 font-bold tabular-nums text-neutral-950">
                          {formatPrice(product.price)}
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
                            onClick={() => openDetail(product)}
                            aria-label={`View ${product.name}`}
                            className="rounded-lg p-2 text-neutral-600 transition hover:bg-orange-100 hover:text-orange-700"
                          >
                            <Eye size={18} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}

                  {!loading && products.length === 0 && (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-5 py-12 text-center text-neutral-500"
                      >
                        <Package
                          size={28}
                          className="mx-auto mb-3 text-neutral-400"
                        />
                        {t.noProducts}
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

      {selectedProduct && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4"
          onClick={closeDetail}
        >
          <div
            className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-lg font-bold text-neutral-950">
                {editing ? t.editTitle : t.detail}
              </h2>

              <button
                type="button"
                onClick={closeDetail}
                disabled={saving || deleting}
                className="rounded-lg p-2 text-neutral-500 hover:bg-neutral-100 disabled:opacity-40"
                aria-label="Close"
              >
                <X size={20} />
              </button>
            </div>

            {editing ? (
              <form className="space-y-4" onSubmit={handleSaveEdit}>
                <div>
                  <label className="mb-1 block text-sm text-neutral-500">
                    {t.name}
                  </label>
                  <input
                    value={editForm.name}
                    onChange={(e) =>
                      setEditForm((form) => ({ ...form, name: e.target.value }))
                    }
                    disabled={saving}
                    className="w-full rounded-xl border border-neutral-300 px-3 py-2.5 text-sm text-neutral-900 outline-none focus:border-orange-400"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-sm text-neutral-500">
                    {t.sku}
                  </label>
                  <input
                    value={editForm.sku}
                    onChange={(e) =>
                      setEditForm((form) => ({ ...form, sku: e.target.value }))
                    }
                    disabled={saving}
                    className="w-full rounded-xl border border-neutral-300 px-3 py-2.5 text-sm text-neutral-900 outline-none focus:border-orange-400"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-sm text-neutral-500">
                    {t.price}
                  </label>
                  <input
                    value={editForm.price}
                    onChange={(e) =>
                      setEditForm((form) => ({
                        ...form,
                        price: e.target.value,
                      }))
                    }
                    disabled={saving}
                    inputMode="decimal"
                    className="w-full rounded-xl border border-neutral-300 px-3 py-2.5 text-sm text-neutral-900 outline-none focus:border-orange-400"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-sm text-neutral-500">
                    {t.descriptionLabel}
                  </label>
                  <textarea
                    value={editForm.description}
                    onChange={(e) =>
                      setEditForm((form) => ({
                        ...form,
                        description: e.target.value,
                      }))
                    }
                    disabled={saving}
                    rows={3}
                    className="w-full resize-none rounded-xl border border-neutral-300 px-3 py-2.5 text-sm text-neutral-900 outline-none focus:border-orange-400"
                  />
                </div>

                <label className="flex items-center gap-2 text-sm text-neutral-700">
                  <input
                    type="checkbox"
                    checked={editForm.is_active}
                    onChange={(e) =>
                      setEditForm((form) => ({
                        ...form,
                        is_active: e.target.checked,
                      }))
                    }
                    disabled={saving}
                    className="h-4 w-4 rounded border-neutral-300 text-orange-500 focus:ring-orange-400"
                  />
                  {t.activeLabel}
                </label>

                {detailError ? (
                  <p className="text-sm text-neutral-600">{detailError}</p>
                ) : null}

                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(false);
                      setEditForm(formFromProduct(selectedProduct));
                      setDetailError("");
                    }}
                    disabled={saving}
                    className="flex-1 rounded-xl border border-neutral-300 px-4 py-3 text-sm font-semibold text-neutral-800 hover:bg-neutral-50 disabled:opacity-40"
                  >
                    {t.cancel}
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="flex-1 rounded-xl bg-orange-500 px-4 py-3 text-sm font-semibold text-white hover:bg-orange-600 disabled:opacity-40"
                  >
                    {saving ? t.saving : t.saveChanges}
                  </button>
                </div>
              </form>
            ) : (
              <>
                <div className="mb-5 flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-orange-100 text-lg font-bold text-orange-700">
                    {selectedProduct.name.charAt(0)}
                  </div>

                  <div>
                    <p className="font-bold text-neutral-950">
                      {selectedProduct.name}
                    </p>
                    <p className="text-sm text-neutral-500">
                      {selectedProduct.id}
                    </p>
                  </div>
                </div>

                <div className="space-y-4 text-sm">
                  <div>
                    <p className="mb-1 text-neutral-500">{t.sku}</p>
                    <p className="flex items-center gap-2 font-semibold text-neutral-900">
                      <Tag size={15} />
                      {selectedProduct.sku}
                    </p>
                  </div>

                  <div>
                    <p className="mb-1 text-neutral-500">{t.price}</p>
                    <p className="font-semibold text-neutral-900">
                      {formatPrice(selectedProduct.price)}
                    </p>
                  </div>

                  <div>
                    <p className="mb-1 text-neutral-500">
                      {t.descriptionLabel}
                    </p>
                    <p className="font-semibold text-neutral-900">
                      {selectedProduct.description?.trim()
                        ? selectedProduct.description
                        : t.noDescription}
                    </p>
                  </div>

                  <div>
                    <p className="mb-1 text-neutral-500">{t.status}</p>
                    <span
                      className={`rounded-full px-3 py-1.5 text-xs font-semibold ${statusStyles[productStatus(selectedProduct)]}`}
                    >
                      {selectedProduct.is_active
                        ? t.activeLabel
                        : t.inactiveLabel}
                    </span>
                  </div>

                  <div>
                    <p className="mb-1 text-neutral-500">{t.created}</p>
                    <p className="flex items-center gap-2 font-semibold text-neutral-900">
                      <CalendarDays size={15} />
                      {formatDisplayDate(selectedProduct.created_at)}
                    </p>
                  </div>
                </div>

                {detailError ? (
                  <p className="mt-4 text-sm text-neutral-600">{detailError}</p>
                ) : null}

                {canWrite ? (
                  <div className="mt-6 space-y-3">
                    <button
                      type="button"
                      onClick={() => {
                        setEditForm(formFromProduct(selectedProduct));
                        setDetailError("");
                        setEditing(true);
                      }}
                      disabled={saving || deleting}
                      className="w-full rounded-xl bg-orange-500 px-4 py-3 text-sm font-semibold text-white hover:bg-orange-600 disabled:opacity-40"
                    >
                      {t.edit}
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleToggleActive()}
                      disabled={saving || deleting}
                      className="w-full rounded-xl border border-neutral-300 px-4 py-3 text-sm font-semibold text-neutral-800 hover:bg-neutral-50 disabled:opacity-40"
                    >
                      {saving
                        ? t.saving
                        : selectedProduct.is_active
                          ? t.deactivate
                          : t.activate}
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleDelete()}
                      disabled={saving || deleting}
                      className="w-full rounded-xl border border-neutral-300 px-4 py-3 text-sm font-semibold text-neutral-800 hover:bg-neutral-50 disabled:opacity-40"
                    >
                      {deleting ? t.deleting : t.delete}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={closeDetail}
                    className="mt-6 w-full rounded-xl bg-neutral-900 px-4 py-3 text-sm font-semibold text-white hover:bg-neutral-800"
                  >
                    {t.close}
                  </button>
                )}

                {canWrite ? (
                  <button
                    type="button"
                    onClick={closeDetail}
                    disabled={saving || deleting}
                    className="mt-3 w-full rounded-xl bg-neutral-900 px-4 py-3 text-sm font-semibold text-white hover:bg-neutral-800 disabled:opacity-40"
                  >
                    {t.close}
                  </button>
                ) : null}
              </>
            )}
          </div>
        </div>
      )}

      {showCreate && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4"
          onClick={closeCreate}
        >
          <div
            className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"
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
                  value={createForm.name}
                  onChange={(e) => {
                    setCreateForm((form) => ({ ...form, name: e.target.value }));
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
                  {t.sku}
                </label>
                <input
                  value={createForm.sku}
                  onChange={(e) => {
                    setCreateForm((form) => ({ ...form, sku: e.target.value }));
                    setCreateFieldErrors((prev) => clearFieldError(prev, "sku"));
                  }}
                  disabled={creating}
                  className={fieldErrorClass(
                    "w-full rounded-xl border border-neutral-300 px-3 py-2.5 text-sm text-neutral-900 outline-none focus:border-orange-400",
                    Boolean(createFieldErrors.sku),
                  )}
                />
                {createFieldErrors.sku ? (
                  <p className="mt-1 text-sm text-red-600">{createFieldErrors.sku}</p>
                ) : null}
              </div>

              <div>
                <label className="mb-1 block text-sm text-neutral-500">
                  {t.price}
                </label>
                <input
                  value={createForm.price}
                  onChange={(e) =>
                    setCreateForm((form) => ({
                      ...form,
                      price: e.target.value,
                    }))
                  }
                  disabled={creating}
                  inputMode="decimal"
                  className="w-full rounded-xl border border-neutral-300 px-3 py-2.5 text-sm text-neutral-900 outline-none focus:border-orange-400"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm text-neutral-500">
                  {t.descriptionLabel}
                </label>
                <textarea
                  value={createForm.description}
                  onChange={(e) =>
                    setCreateForm((form) => ({
                      ...form,
                      description: e.target.value,
                    }))
                  }
                  disabled={creating}
                  rows={3}
                  className="w-full resize-none rounded-xl border border-neutral-300 px-3 py-2.5 text-sm text-neutral-900 outline-none focus:border-orange-400"
                />
              </div>

              <label className="flex items-center gap-2 text-sm text-neutral-700">
                <input
                  type="checkbox"
                  checked={createForm.is_active}
                  onChange={(e) =>
                    setCreateForm((form) => ({
                      ...form,
                      is_active: e.target.checked,
                    }))
                  }
                  disabled={creating}
                  className="h-4 w-4 rounded border-neutral-300 text-orange-500 focus:ring-orange-400"
                />
                {t.activeLabel}
              </label>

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
