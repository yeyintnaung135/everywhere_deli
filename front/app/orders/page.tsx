"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import DateRangeFilter from "@/components/DateRangeFilter";
import SearchableSelect from "@/components/SearchableSelect";
import Sidebar from "@/components/Sidebar";
import { useAuth } from "@/components/auth/AuthProvider";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { ApiError } from "@/lib/api";
import { formatDateRangeLabel } from "@/lib/dateRange";
import { usePersistedDateRange } from "@/lib/usePersistedDateRange";
import {
  clearFieldError,
  fieldErrorClass,
  parseFieldErrors,
  translateValidationMessage,
} from "@/lib/formErrors";
import {
  ALL_ORDER_STATUSES,
  cancelOrder,
  countOrders,
  createOrder,
  deleteOrderParcelPhoto,
  exportOrdersExcel,
  getOrderDetail,
  getOrderStats,
  isAllowedParcelPhoto,
  listOrders,
  MAX_PARCEL_PHOTO_BYTES,
  parseUiStatusFromQuery,
  uiStatusToApi,
  updateOrder,
  updateOrderStatus,
  uploadOrderParcelPhoto,
  type UiOrderStatusFilter,
} from "@/lib/orders";
import { createOrderPayment, listOrderPayments } from "@/lib/payments";
import { listShops } from "@/lib/shops";
import type {
  ApiFulfillmentChannel,
  ApiOrderPaymentType,
  ApiOrderStatus,
  ApiPayment,
  ApiPaymentMethod,
  ApiPaymentStatus,
  ApiShop,
  OrderRow,
} from "@/lib/types";
import { uiCopy } from "@/lib/bilingual";
import {
  cityOptions,
  defaultTownshipForCity,
  displayLocationName,
  townshipsForCity,
} from "@/lib/myanmarLocations";
import { DEFAULT_LOCATION, formatReceiverLocation, mapOrder } from "@/lib/types";
import {
  Search,
  Plus,
  Filter,
  Eye,
  ShoppingCart,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  X,
  Phone,
  CalendarDays,
  User,
  CreditCard,
  Store,
  MapPin,
  Truck,
  Wallet,
  Trash2,
  Download,
} from "lucide-react";

const translations = {
  en: {
    title: "Orders",
    description: "Manage delivery orders from shops to receivers.",
    dashboard: "Dashboard",
    create: "Create Order",
    total: "Total Orders",
    pending: "Pending Orders",
    revenue: "Total Collect Amount",
    all: "All Orders",
    search: "Search shop, customer, order...",
    allStatus: "All Status",
    orderId: "Order ID",
    shop: "Shop",
    customer: "Receiver",
    pickupDate: "Pickup",
    deliveryDate: "Delivery Date",
    deliveryDateRequired: "Delivery date is required when channel is Delivery.",
    date: "Created",
    original: "Original Amt",
    deliveryFee: "Deli Fee",
    royalChgs: "Royal Chgs",
    amount: "Collect Amt",
    channel: "Channel",
    paymentType: "Pay Type",
    payment: "Payment",
    status: "Status",
    action: "Action",
    found: "orders found",
    noOrders: "No delivery orders found",
    paid: "Paid",
    unpaid: "Unpaid",
    partial: "Partial",
    processing: "Processing",
    shipping: "Shipping",
    completed: "Completed",
    cancelled: "Cancelled",
    pendingLabel: "Pending",
    confirmedLabel: "Confirmed",
    detail: "Order Details",
    phone: "Phone",
    phone2: "Phone 2",
    address: "Address",
    city: "City",
    township: "Township",
    note: "Note",
    close: "Close",
    delete: "Delete",
    deleting: "Deleting…",
    deleteConfirmTitle: "Cancel order?",
    deleteConfirm: "This order will be marked as Cancelled and kept in history.",
    deleteConfirmYes: "Yes, cancel order",
    deleteConfirmNo: "Keep order",
    showing: "Showing",
    of: "of",
    previous: "Previous",
    next: "Next",
    perPage: "per page",
    createTitle: "Create Delivery Order",
    selectShop: "Select shop",
    receiverName: "Receiver name",
    receiverPhone: "Receiver phone 1",
    receiverPhone2: "Receiver phone 2",
    receiverAddress: "Address",
    receiverCity: "City",
    receiverTownship: "Township",
    searchLocation: "Type to search",
    noLocationMatches: "No matches",
    receiverNamePlaceholder: "Type receiver name",
    receiverPhonePlaceholder: "09xxxxxxxxx",
    receiverPhone2Placeholder: "Optional",
    receiverAddressPlaceholder: "Optional address",
    cashPaid: "Cash Paid",
    deliChgsOnly: "Deli Chgs Only",
    packageOnly: "Package Only",
    channelDelivery: "Delivery",
    channelRoyal: "Royal",
    channelFreelance: "Freelance",
    channelGate: "Gate",
    channelNotDelivery: "Not Delivery",
    channelReturn: "Return",
    save: "Create Order",
    cancel: "Cancel",
    shopRequired: "Shop is required.",
    customerRequired: "Receiver name is required.",
    phoneRequired: "Receiver phone is required.",
    creating: "Saving…",
    loading: "Loading…",
    noShops: "No shops available.",
    noNote: "No note",
    paidAmount: "Paid",
    remaining: "Remaining",
    paymentHistory: "Payment History",
    noPayments: "No payments recorded.",
    recordPayment: "Record Payment",
    payAmount: "Amount",
    payMethod: "Method",
    payReference: "Reference",
    payNote: "Note",
    paySave: "Save Payment",
    paying: "Saving…",
    amountRequired: "Amount is required.",
    cash: "Cash",
    kpay: "KPay",
    ayaPay: "AYA Pay",
    settlement: "Settlement",
    cashPaidToShop: "Cash Paid to Shop",
    cashPaidDate: "Cash Paid Date",
    cashPaidAmt: "Cash Paid Amount",
    royalSettlement: "Royal Settlement",
    royalAmount: "Royal Amount",
    royalReceiveDate: "Royal Receive Date",
    royalPayStatus: "Royal Pay Status",
    royalReceiveAmt: "Royal Receive Amount",
    saveSettlement: "Save Settlement",
    savingSettlement: "Saving…",
    updateStatus: "Update status",
    saveStatus: "Save status",
    updatingStatus: "Updating…",
    parcelPhoto: "Parcel photo",
    parcelPhotoHint: "JPEG, PNG, or WebP. Max 5MB.",
    parcelPhotoRequiredType:
      "Only photo files are allowed (JPEG, PNG, or WebP).",
    parcelPhotoTooLarge: "Parcel photo must be 5MB or smaller.",
    choosePhoto: "Choose photo",
    replacePhoto: "Replace photo",
    removePhoto: "Remove photo",
    noParcelPhoto: "No parcel photo attached.",
    uploadingPhoto: "Uploading…",
    editJob: "Order details",
    saveJob: "Save order",
    savingJob: "Saving…",
    inactiveShopLocked:
      "This shop is inactive. Restore the shop before updating this order.",
    export: "Export",
    exportTitle: "Export orders",
    exportConfirm: "Download",
    exporting: "Exporting…",
    exportError: "Export failed.",
    allShops: "All shops",
    allPaymentTypes: "All payment types",
    allChannels: "All channels",
    allPaymentStatuses: "All payment statuses",
  },
  my: {
    title: "အော်ဒါများ",
    description: "ဆိုင်မှ လက်ခံသူသို့ ပို့ဆောင်မှုများကို စီမံရန်",
    dashboard: "ပင်မစာမျက်နှာ",
    create: "အော်ဒါအသစ်",
    total: "အော်ဒါစုစုပေါင်း",
    pending: "စောင့်ဆိုင်းနေသောအော်ဒါ",
    revenue: "ကောက်ခံငွေစုစုပေါင်း",
    all: "အော်ဒါအားလုံး",
    search: "ဆိုင်၊ လက်ခံသူ၊ အော်ဒါရှာရန်...",
    allStatus: "အခြေအနေအားလုံး",
    orderId: "အော်ဒါနံပါတ်",
    shop: "ဆိုင်",
    customer: "လက်ခံသူ",
    pickupDate: "ကောက်ယူရက်",
    deliveryDate: "ပို့ဆောင်ရက်",
    deliveryDateRequired: "Channel က Delivery ဖြစ်ရင် ပို့ဆောင်ရက် လိုအပ်သည်။",
    date: "ဖန်တီးရက်",
    original: "မူရင်းငွေ",
    deliveryFee: "ပို့ဆောင်ခ",
    royalChgs: "Royal Chgs",
    amount: "ကောက်ခံငွေ",
    channel: "လမ်းကြောင်း",
    paymentType: "ငွေပေးအမျိုးအစား",
    payment: "ငွေပေးချေမှု",
    status: "အခြေအနေ",
    action: "လုပ်ဆောင်ချက်",
    found: "ခု တွေ့ရှိသည်",
    noOrders: "ပို့ဆောင်မှုအော်ဒါမတွေ့ပါ",
    paid: "ပေးချေပြီး",
    unpaid: "မပေးချေရသေး",
    partial: "တစ်စိတ်တစ်ပိုင်း",
    processing: "လုပ်ဆောင်နေဆဲ",
    shipping: "ပို့ဆောင်နေဆဲ",
    completed: "ပြီးဆုံး",
    cancelled: "ပယ်ဖျက်",
    pendingLabel: "စောင့်ဆိုင်းဆဲ",
    confirmedLabel: "အတည်ပြုပြီး",
    detail: "အော်ဒါအချက်အလက်",
    phone: "ဖုန်း",
    phone2: "ဖုန်း ၂",
    address: "လိပ်စာ",
    city: "မြို့",
    township: "မြို့နယ်",
    note: "မှတ်ချက်",
    close: "ပိတ်ရန်",
    delete: "ဖျက်ရန်",
    deleting: "ဖျက်နေသည်…",
    deleteConfirmTitle: "အော်ဒါပယ်ဖျက်မလား။",
    deleteConfirm: "ဤအော်ဒါကို Cancelled အဖြစ် သိမ်းထားမည်။",
    deleteConfirmYes: "ပယ်ဖျက်မည်",
    deleteConfirmNo: "မပယ်ဖျက်ပါ",
    showing: "ပြသနေသည်",
    of: "စုစုပေါင်း",
    previous: "နောက်သို့",
    next: "ရှေ့သို့",
    perPage: "ခု / စာမျက်နှာ",
    createTitle: "ပို့ဆောင်မှုအော်ဒါအသစ်",
    selectShop: "ဆိုင်ရွေးရန်",
    receiverName: "လက်ခံသူအမည်",
    receiverPhone: "လက်ခံသူဖုန်း ၁",
    receiverPhone2: "လက်ခံသူဖုန်း ၂",
    receiverAddress: "လိပ်စာ",
    receiverCity: "မြို့",
    receiverTownship: "မြို့နယ်",
    searchLocation: "ရိုက်ရှာရန်",
    noLocationMatches: "မတွေ့ပါ",
    receiverNamePlaceholder: "လက်ခံသူအမည် ရိုက်ထည့်ရန်",
    receiverPhonePlaceholder: "09xxxxxxxxx",
    receiverPhone2Placeholder: "မဖြစ်မနေမဟုတ်",
    receiverAddressPlaceholder: "လိပ်စာ (မဖြစ်မနေမဟုတ်)",
    cashPaid: "Cash Paid",
    deliChgsOnly: "Deli Chgs Only",
    packageOnly: "Package Only",
    channelDelivery: "Delivery",
    channelRoyal: "Royal",
    channelFreelance: "Freelance",
    channelGate: "Gate",
    channelNotDelivery: "Not Delivery",
    channelReturn: "Return",
    save: "အော်ဒါဖန်တီးရန်",
    cancel: "ပယ်ဖျက်ရန်",
    shopRequired: "ဆိုင်လိုအပ်သည်။",
    customerRequired: "လက်ခံသူအမည်လိုအပ်သည်။",
    phoneRequired: "လက်ခံသူဖုန်းလိုအပ်သည်။",
    creating: "သိမ်းနေသည်…",
    loading: "ဖွင့်နေသည်…",
    noShops: "ဆိုင်မရှိပါ။",
    noNote: "မှတ်ချက်မရှိပါ",
    paidAmount: "ပေးပြီး",
    remaining: "ကျန်ငွေ",
    paymentHistory: "ငွေပေးချေမှုမှတ်တမ်း",
    noPayments: "ငွေပေးချေမှုမရှိပါ။",
    recordPayment: "ငွေကောက်ခံမှတ်ရန်",
    payAmount: "ပမာဏ",
    payMethod: "နည်းလမ်း",
    payReference: "ကိုးကား",
    payNote: "မှတ်ချက်",
    paySave: "ငွေသိမ်းရန်",
    paying: "သိမ်းနေသည်…",
    amountRequired: "ပမာဏလိုအပ်သည်။",
    cash: "ငွေသား",
    kpay: "KPay",
    ayaPay: "AYA Pay",
    settlement: "အခြေချမှု",
    cashPaidToShop: "ဆိုင်သို့ COD ပြန်ပေး",
    cashPaidDate: "ပေးသည့်ရက်",
    cashPaidAmt: "ပေးသည့်ပမာဏ",
    royalSettlement: "Royal အခြေချမှု",
    royalAmount: "Royal ပမာဏ",
    royalReceiveDate: "Royal လက်ခံရက်",
    royalPayStatus: "Royal ငွေအခြေအနေ",
    royalReceiveAmt: "Royal လက်ခံပမာဏ",
    saveSettlement: "အခြေချမှုသိမ်းရန်",
    savingSettlement: "သိမ်းနေသည်…",
    updateStatus: "အခြေအနေပြောင်းရန်",
    saveStatus: "အခြေအနေသိမ်းရန်",
    updatingStatus: "ပြောင်းနေသည်…",
    parcelPhoto: "ပါဆယ်ပုံ",
    parcelPhotoHint: "JPEG, PNG, သို့မဟုတ် WebP။ အများဆုံး 5MB။",
    parcelPhotoRequiredType: "ဓာတ်ပုံဖိုင်သာ တင်နိုင်သည် (JPEG, PNG, WebP)။",
    parcelPhotoTooLarge: "ပါဆယ်ပုံသည် 5MB ထက် မကျော်ရ။",
    choosePhoto: "ပုံရွေးရန်",
    replacePhoto: "ပုံပြောင်းရန်",
    removePhoto: "ပုံဖယ်ရန်",
    noParcelPhoto: "ပါဆယ်ပုံ မတွဲရသေးပါ။",
    uploadingPhoto: "တင်နေသည်…",
    editJob: "အော်ဒါအချက်အလက်",
    saveJob: "အော်ဒါသိမ်းရန်",
    savingJob: "သိမ်းနေသည်…",
    inactiveShopLocked:
      "ဤဆိုင်ကို ပိတ်ထားသည်။ အော်ဒါပြင်ရန် ဆိုင်ကို အရင် ပြန်ဖွင့်ပါ။",
    export: "ထုတ်ယူရန်",
    exportTitle: "အော်ဒါများ ထုတ်ယူရန်",
    exportConfirm: "ဒေါင်းလုဒ်",
    exporting: "ထုတ်ယူနေသည်…",
    exportError: "ထုတ်ယူရန် မအောင်မြင်ပါ။",
    allShops: "ဆိုင်အားလုံး",
    allPaymentTypes: "ငွေပေးအမျိုးအစားအားလုံး",
    allChannels: "လမ်းကြောင်းအားလုံး",
    allPaymentStatuses: "ငွေပေးအခြေအနေအားလုံး",
  },
};

const statusStyles: Record<string, string> = {
  Pending: "bg-amber-50 text-amber-800",
  Confirmed: "bg-sky-50 text-sky-800",
  Processing: "bg-blue-50 text-blue-800",
  Shipping: "bg-orange-50 text-orange-800",
  Completed: "bg-green-50 text-green-800",
  Cancelled: "bg-red-50 text-red-800",
  Paid: "bg-green-50 text-green-800",
  Unpaid: "bg-red-50 text-red-800",
  Partial: "bg-amber-50 text-amber-800",
};

function Badge({ value, label }: { value: string; label: string }) {
  return (
    <span
      className={`inline-flex whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold ${statusStyles[value] ?? "bg-neutral-100 text-neutral-700"}`}
    >
      {label}
    </span>
  );
}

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

function formatMoney(amount: number) {
  return amount.toLocaleString();
}

function todayInputValue() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

export default function OrdersPage() {
  const { language } = useLanguage();

  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen w-full items-center justify-center bg-[#f8f9fb] text-sm text-neutral-500">
          {uiCopy(language, { en: "Loading…", my: "ဖွင့်နေသည်…" })}
        </div>
      }
    >
      <OrdersPageContent />
    </Suspense>
  );
}

function OrdersPageContent() {
  const { language, t: globalT } = useLanguage();
  const { canWrite, user } = useAuth();
  const searchParams = useSearchParams();
  const canEditOrder = user?.role === "admin";
  const t = uiCopy(language, translations);
  const {
    createdFrom,
    createdTo,
    setCreatedFrom,
    setCreatedTo,
    ready: dateReady,
  } = usePersistedDateRange();

  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [resultCount, setResultCount] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [pendingCount, setPendingCount] = useState(0);
  const [totalCollectAmount, setTotalCollectAmount] = useState<number | null>(
    null,
  );
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState(() =>
    parseUiStatusFromQuery(searchParams.get("status")),
  );
  const [channelFilter, setChannelFilter] = useState<
    "All" | ApiFulfillmentChannel
  >("All");
  const [paymentTypeFilter, setPaymentTypeFilter] = useState<
    "All" | ApiOrderPaymentType
  >("All");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);
  const [selectedOrder, setSelectedOrder] = useState<OrderRow | null>(null);
  const canMutateSelectedOrder =
    canEditOrder && Boolean(selectedOrder?.shopIsActive);
  const [orderPayments, setOrderPayments] = useState<ApiPayment[]>([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [showPayForm, setShowPayForm] = useState(false);
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState<ApiPaymentMethod>("cash");
  const [payReference, setPayReference] = useState("");
  const [payNote, setPayNote] = useState("");
  const [payError, setPayError] = useState("");
  const [payFieldErrors, setPayFieldErrors] = useState<Record<string, string>>(
    {},
  );
  const [paying, setPaying] = useState(false);
  const [settleCashPaidAt, setSettleCashPaidAt] = useState("");
  const [settleCashPaidAmount, setSettleCashPaidAmount] = useState("");
  const [settleRoyalAmount, setSettleRoyalAmount] = useState("");
  const [settleRoyalReceiveDate, setSettleRoyalReceiveDate] = useState("");
  const [settleRoyalPayStatus, setSettleRoyalPayStatus] = useState("");
  const [settleRoyalReceiveAmount, setSettleRoyalReceiveAmount] = useState("");
  const [settleError, setSettleError] = useState("");
  const [savingSettlement, setSavingSettlement] = useState(false);
  const [statusError, setStatusError] = useState("");
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [editStatus, setEditStatus] = useState<ApiOrderStatus>("pending");
  const [showCreate, setShowCreate] = useState(false);
  const [shopOptions, setShopOptions] = useState<ApiShop[]>([]);
  const [createShopId, setCreateShopId] = useState("");
  const [createReceiverName, setCreateReceiverName] = useState("");
  const [createReceiverPhone, setCreateReceiverPhone] = useState("");
  const [createReceiverPhone2, setCreateReceiverPhone2] = useState("");
  const [createReceiverAddress, setCreateReceiverAddress] = useState("");
  const [createReceiverCity, setCreateReceiverCity] = useState(DEFAULT_LOCATION);
  const [createReceiverTownship, setCreateReceiverTownship] =
    useState(DEFAULT_LOCATION);
  const [createPickupDate, setCreatePickupDate] = useState("");
  const [createDeliveryDate, setCreateDeliveryDate] = useState("");
  const [createOriginalAmount, setCreateOriginalAmount] = useState("");
  const [createDeliveryFee, setCreateDeliveryFee] = useState("");
  const [createRoyalChgs, setCreateRoyalChgs] = useState("");
  const [createPaymentType, setCreatePaymentType] =
    useState<ApiOrderPaymentType>("cash_paid");
  const [createChannel, setCreateChannel] =
    useState<ApiFulfillmentChannel>("delivery");
  const [createNote, setCreateNote] = useState("");
  const [createParcelPhoto, setCreateParcelPhoto] = useState<File | null>(null);
  const [createParcelPreview, setCreateParcelPreview] = useState("");
  const [createError, setCreateError] = useState("");
  const [createFieldErrors, setCreateFieldErrors] = useState<
    Record<string, string>
  >({});
  const [creating, setCreating] = useState(false);
  const [loadingOptions, setLoadingOptions] = useState(false);
  const [photoError, setPhotoError] = useState("");
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [editShopId, setEditShopId] = useState("");
  const [editReceiverName, setEditReceiverName] = useState("");
  const [editReceiverPhone, setEditReceiverPhone] = useState("");
  const [editReceiverPhone2, setEditReceiverPhone2] = useState("");
  const [editReceiverAddress, setEditReceiverAddress] = useState("");
  const [editReceiverCity, setEditReceiverCity] = useState(DEFAULT_LOCATION);
  const [editReceiverTownship, setEditReceiverTownship] =
    useState(DEFAULT_LOCATION);
  const [editPickupDate, setEditPickupDate] = useState("");
  const [editDeliveryDate, setEditDeliveryDate] = useState("");
  const [editOriginalAmount, setEditOriginalAmount] = useState("");
  const [editDeliveryFee, setEditDeliveryFee] = useState("");
  const [editRoyalChgs, setEditRoyalChgs] = useState("");
  const [editPaymentType, setEditPaymentType] =
    useState<ApiOrderPaymentType>("cash_paid");
  const [editChannel, setEditChannel] =
    useState<ApiFulfillmentChannel>("delivery");
  const [editNote, setEditNote] = useState("");
  const [editJobError, setEditJobError] = useState("");
  const [editFieldErrors, setEditFieldErrors] = useState<
    Record<string, string>
  >({});
  const [savingJob, setSavingJob] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false);
  const [cancelConfirmSource, setCancelConfirmSource] = useState<
    "delete" | "save" | "status" | null
  >(null);
  const [showExport, setShowExport] = useState(false);
  const [exportFrom, setExportFrom] = useState("");
  const [exportTo, setExportTo] = useState("");
  const [exportStatus, setExportStatus] =
    useState<UiOrderStatusFilter>("All");
  const [exportShopId, setExportShopId] = useState("");
  const [exportPaymentType, setExportPaymentType] = useState<
    "All" | ApiOrderPaymentType
  >("All");
  const [exportChannel, setExportChannel] = useState<
    "All" | ApiFulfillmentChannel
  >("All");
  const [exportPaymentStatus, setExportPaymentStatus] = useState<
    "All" | ApiPaymentStatus
  >("All");
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState("");
  const [exportLoadingShops, setExportLoadingShops] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadToken, setReloadToken] = useState(0);

  const previewTotal = useMemo(() => {
    const original = Number(createOriginalAmount) || 0;
    const fee = Number(createDeliveryFee) || 0;
    return original + fee;
  }, [createOriginalAmount, createDeliveryFee]);

  const dateRangeLabel = useMemo(
    () =>
      formatDateRangeLabel(createdFrom, createdTo, {
        from: globalT.common.dateFrom,
        to: globalT.common.dateTo,
        results: globalT.common.results,
      }),
    [
      createdFrom,
      createdTo,
      globalT.common.dateFrom,
      globalT.common.dateTo,
      globalT.common.results,
    ],
  );

  const statusQuery = searchParams.get("status");

  useEffect(() => {
    const nextStatus = parseUiStatusFromQuery(statusQuery);
    setStatus((current) => (current === nextStatus ? current : nextStatus));
    setCurrentPage(1);
  }, [statusQuery]);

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
    const dateParams = {
      createdFrom: createdFrom || null,
      createdTo: createdTo || null,
    };
    const [total, pending, stats] = await Promise.all([
      countOrders({ excludeStatus: "cancelled", ...dateParams }),
      countOrders({ status: "pending", ...dateParams }),
      getOrderStats(dateParams),
    ]);

    setTotalCount(total);
    setPendingCount(pending);
    setTotalCollectAmount(Number(stats.total_collect_amount) || 0);
  }, [createdFrom, createdTo]);

  useEffect(() => {
    if (!dateReady) {
      return;
    }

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
  }, [loadStats, reloadToken, dateReady]);

  useEffect(() => {
    if (!dateReady) {
      return;
    }

    let cancelled = false;

    async function load() {
      setLoading(true);
      setError("");

      try {
        const apiStatus = uiStatusToApi(status);
        const { orders: rows, meta } = await listOrders({
          page: currentPage,
          pageSize,
          search,
          status: apiStatus,
          excludeStatus: apiStatus ? null : "cancelled",
          fulfillmentChannel: channelFilter === "All" ? null : channelFilter,
          paymentType: paymentTypeFilter === "All" ? null : paymentTypeFilter,
          createdFrom: createdFrom || null,
          createdTo: createdTo || null,
        });

        if (cancelled) {
          return;
        }

        setOrders(rows);
        setResultCount(meta.count);

        const pageCount = Math.max(1, Math.ceil(meta.count / pageSize) || 1);
        if (meta.count > 0 && currentPage > pageCount) {
          setCurrentPage(pageCount);
        }
      } catch (err) {
        if (!cancelled) {
          setError(getErrorMessage(err, language));
          setOrders([]);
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
  }, [
    currentPage,
    pageSize,
    search,
    status,
    channelFilter,
    paymentTypeFilter,
    createdFrom,
    createdTo,
    reloadToken,
    language,
    dateReady,
  ]);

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

  const statusLabel = (value: string) => {
    const labels: Record<string, string> = {
      Pending: t.pendingLabel,
      Confirmed: t.confirmedLabel,
      Processing: t.processing,
      Shipping: t.shipping,
      Completed: t.completed,
      Cancelled: t.cancelled,
      Paid: t.paid,
      Unpaid: t.unpaid,
      Partial: t.partial,
    };

    return labels[value] ?? value;
  };

  const apiStatusLabel = (value: ApiOrderStatus) => {
    const labels: Record<ApiOrderStatus, string> = {
      pending: t.pendingLabel,
      confirmed: t.confirmedLabel,
      processing: t.processing,
      shipping: t.shipping,
      completed: t.completed,
      cancelled: t.cancelled,
    };

    return labels[value] ?? value;
  };

  const paymentTypeLabel = (value: ApiOrderPaymentType) => {
    const labels: Record<ApiOrderPaymentType, string> = {
      cash_paid: t.cashPaid,
      deli_chgs_only: t.deliChgsOnly,
      package_only: t.packageOnly,
    };
    return labels[value] ?? value;
  };

  const channelLabel = (value: ApiFulfillmentChannel) => {
    const labels: Record<ApiFulfillmentChannel, string> = {
      delivery: t.channelDelivery,
      royal: t.channelRoyal,
      freelance: t.channelFreelance,
      gate: t.channelGate,
      not_delivery: t.channelNotDelivery,
      return: t.channelReturn,
    };
    return labels[value] ?? value;
  };

  const payMethodLabel = (value: ApiPaymentMethod) => {
    const labels: Record<ApiPaymentMethod, string> = {
      cash: t.cash,
      kpay: t.kpay,
      aya_pay: t.ayaPay,
    };
    return labels[value] ?? value;
  };

  function resetPayForm(remaining = 0) {
    setPayAmount(remaining > 0 ? String(remaining) : "");
    setPayMethod("cash");
    setPayReference("");
    setPayNote("");
    setPayError("");
    setShowPayForm(false);
  }

  function initSettlementFromOrder(order: {
    cash_paid_at?: string | null;
    cash_paid_amount?: string;
    royal_amount?: string;
    royal_receive_date?: string | null;
    royal_payment_status?: string;
    royal_receive_amount?: string;
  }) {
    setSettleCashPaidAt(order.cash_paid_at ?? "");
    setSettleCashPaidAmount(
      order.cash_paid_amount && Number(order.cash_paid_amount) !== 0
        ? order.cash_paid_amount
        : "",
    );
    setSettleRoyalAmount(
      order.royal_amount && Number(order.royal_amount) !== 0
        ? order.royal_amount
        : "",
    );
    setSettleRoyalReceiveDate(order.royal_receive_date ?? "");
    setSettleRoyalPayStatus(order.royal_payment_status ?? "");
    setSettleRoyalReceiveAmount(
      order.royal_receive_amount && Number(order.royal_receive_amount) !== 0
        ? order.royal_receive_amount
        : "",
    );
    setSettleError("");
  }

  function initJobEditFromDetail(detail: {
    shop: { id: number } | null;
    customer: {
      name: string;
      phone: string;
      phone2?: string;
      address?: string;
      city?: string;
      township?: string;
    };
    pickup_date: string | null;
    delivery_date: string | null;
    original_amount: string;
    delivery_fee: string;
    royal_amount?: string;
    payment_type?: ApiOrderPaymentType;
    fulfillment_channel?: ApiFulfillmentChannel;
    note: string;
    status: ApiOrderStatus;
  }) {
    setEditShopId(detail.shop ? String(detail.shop.id) : "");
    setEditReceiverName(detail.customer.name ?? "");
    setEditReceiverPhone(detail.customer.phone ?? "");
    setEditReceiverPhone2(detail.customer.phone2?.trim() || "");
    setEditReceiverAddress(detail.customer.address?.trim() || "");
    setEditReceiverCity(detail.customer.city?.trim() || DEFAULT_LOCATION);
    setEditReceiverTownship(
      detail.customer.township?.trim() || DEFAULT_LOCATION,
    );
    setEditPickupDate(detail.pickup_date ?? "");
    setEditDeliveryDate(detail.delivery_date ?? "");
    setEditOriginalAmount(
      detail.original_amount && Number(detail.original_amount) !== 0
        ? String(Number(detail.original_amount))
        : "",
    );
    setEditDeliveryFee(
      detail.delivery_fee && Number(detail.delivery_fee) !== 0
        ? String(Number(detail.delivery_fee))
        : "",
    );
    setEditRoyalChgs(
      detail.royal_amount && Number(detail.royal_amount) !== 0
        ? String(Number(detail.royal_amount))
        : "",
    );
    setEditPaymentType(detail.payment_type ?? "cash_paid");
    setEditChannel(detail.fulfillment_channel ?? "delivery");
    setEditNote(detail.note?.trim() || "");
    setEditStatus(detail.status);
    setEditJobError("");
    setEditFieldErrors({});
  }

  async function openOrderDetail(order: OrderRow) {
    setSelectedOrder(order);
    setDetailLoading(true);
    setOrderPayments([]);
    resetPayForm(order.remainingBalance);
    setSettleError("");
    setStatusError("");
    setPhotoError("");
    setEditStatus(order.apiStatus);

    try {
      const [detail, paymentsResult, shopsResult] = await Promise.all([
        getOrderDetail(order.dbId),
        listOrderPayments(order.dbId, { page: 1, pageSize: 50 }),
        canEditOrder
          ? listShops({ page: 1, pageSize: 100, isActive: true })
          : Promise.resolve(null),
      ]);
      const row = mapOrder(detail);
      setSelectedOrder(row);
      initJobEditFromDetail(detail);
      setOrderPayments(paymentsResult.payments);
      initSettlementFromOrder(detail);
      resetPayForm(row.remainingBalance);
      if (shopsResult) {
        const shops = [...shopsResult.shops];
        // Keep the job's current shop visible even if it was soft-deleted.
        const currentShop = detail.shop;
        if (
          currentShop &&
          !shops.some((shop) => shop.id === currentShop.id)
        ) {
          shops.unshift({
            id: currentShop.id,
            name: currentShop.name,
            phone: currentShop.phone,
            address: "",
            note: "",
            is_active: currentShop.is_active,
            created_at: "",
            updated_at: "",
          });
        }
        setShopOptions(shops);
      }
    } catch (err) {
      setPayError(getErrorMessage(err, language));
    } finally {
      setDetailLoading(false);
    }
  }

  async function handleSaveJobDetails(event: FormEvent) {
    event.preventDefault();

    if (!selectedOrder || savingJob || !selectedOrder.shopIsActive) {
      return;
    }

    const nextErrors: Record<string, string> = {};
    if (!editShopId) {
      nextErrors.shop = t.shopRequired;
    }
    if (!editReceiverName.trim()) {
      nextErrors.receiver_name = t.customerRequired;
    }
    if (!editReceiverPhone.trim()) {
      nextErrors.receiver_phone = t.phoneRequired;
    }
    if (editChannel === "delivery" && !editDeliveryDate) {
      nextErrors.delivery_date = t.deliveryDateRequired;
    }
    if (Object.keys(nextErrors).length > 0) {
      setEditFieldErrors(nextErrors);
      setEditJobError("");
      return;
    }

    if (editStatus === "cancelled" && selectedOrder.apiStatus !== "cancelled") {
      if (selectedOrder.apiStatus === "completed") {
        return;
      }
      setCancelConfirmSource("save");
      setCancelConfirmOpen(true);
      return;
    }

    await persistJobDetails();
  }

  async function persistJobDetails() {
    if (!selectedOrder || savingJob || !selectedOrder.shopIsActive) {
      return;
    }

    setSavingJob(true);
    setEditJobError("");
    setEditFieldErrors({});

    try {
      await updateOrder(selectedOrder.dbId, {
        shop: Number(editShopId),
        receiver_name: editReceiverName,
        receiver_phone: editReceiverPhone,
        receiver_phone2: editReceiverPhone2,
        receiver_address: editReceiverAddress,
        receiver_city: editReceiverCity,
        receiver_township: editReceiverTownship,
        pickup_date: editPickupDate || null,
        delivery_date:
          editChannel === "delivery" ? editDeliveryDate || null : null,
        original_amount: editOriginalAmount || "0",
        delivery_fee: editDeliveryFee || "0",
        royal_amount: editChannel === "royal" ? editRoyalChgs || "0" : "0",
        payment_type: editPaymentType,
        fulfillment_channel: editChannel,
        note: editNote,
      });

      if (editStatus !== selectedOrder.apiStatus) {
        await updateOrderStatus(selectedOrder.dbId, editStatus);
      }

      await refreshSelectedOrder(selectedOrder.dbId);
      setReloadToken((token) => token + 1);
    } catch (err) {
      const parsed = parseFieldErrors(err, language);
      setEditFieldErrors(parsed.fields);
      setEditJobError(parsed.form || "");
    } finally {
      setSavingJob(false);
    }
  }

  async function handleDetailParcelPhotoChange(file: File | null) {
    if (!selectedOrder || !file || uploadingPhoto) {
      return;
    }

    const validationError = validateParcelPhotoFile(file);
    if (validationError) {
      setPhotoError(validationError);
      return;
    }

    setUploadingPhoto(true);
    setPhotoError("");

    try {
      await uploadOrderParcelPhoto(selectedOrder.dbId, file);
      await refreshSelectedOrder(selectedOrder.dbId);
      setReloadToken((token) => token + 1);
    } catch (err) {
      setPhotoError(getErrorMessage(err, language));
    } finally {
      setUploadingPhoto(false);
    }
  }

  async function handleRemoveParcelPhoto() {
    if (!selectedOrder || uploadingPhoto) {
      return;
    }

    setUploadingPhoto(true);
    setPhotoError("");

    try {
      await deleteOrderParcelPhoto(selectedOrder.dbId);
      await refreshSelectedOrder(selectedOrder.dbId);
      setReloadToken((token) => token + 1);
    } catch (err) {
      setPhotoError(getErrorMessage(err, language));
    } finally {
      setUploadingPhoto(false);
    }
  }

  function handleDeleteOrder() {
    if (
      !selectedOrder ||
      !canMutateSelectedOrder ||
      deleting ||
      selectedOrder.status === "Cancelled" ||
      selectedOrder.status === "Completed"
    ) {
      return;
    }

    setCancelConfirmSource("delete");
    setCancelConfirmOpen(true);
  }

  function closeCancelConfirm() {
    if (deleting || savingJob || updatingStatus) {
      return;
    }
    setCancelConfirmOpen(false);
    setCancelConfirmSource(null);
  }

  async function confirmCancelJob() {
    if (!selectedOrder || !cancelConfirmSource || !selectedOrder.shopIsActive) {
      return;
    }

    const source = cancelConfirmSource;

    if (source === "delete") {
      setDeleting(true);
      setStatusError("");

      try {
        await cancelOrder(selectedOrder.dbId);
        setCancelConfirmOpen(false);
        setCancelConfirmSource(null);
        setSelectedOrder(null);
        setOrderPayments([]);
        resetPayForm();
        setSettleError("");
        setStatusError("");
        setPhotoError("");
        setReloadToken((token) => token + 1);
      } catch (err) {
        setStatusError(getErrorMessage(err, language));
      } finally {
        setDeleting(false);
      }
      return;
    }

    if (source === "save") {
      setCancelConfirmOpen(false);
      setCancelConfirmSource(null);
      await persistJobDetails();
      return;
    }

    if (source === "status") {
      setCancelConfirmOpen(false);
      setCancelConfirmSource(null);
      await persistStatusUpdate();
    }
  }

  function closeOrderDetail() {
    if (
      paying ||
      savingSettlement ||
      updatingStatus ||
      uploadingPhoto ||
      savingJob ||
      deleting ||
      cancelConfirmOpen
    ) {
      return;
    }

    setSelectedOrder(null);
    setOrderPayments([]);
    resetPayForm();
    setSettleError("");
    setStatusError("");
    setPhotoError("");
    setEditJobError("");
  }

  async function handleStatusUpdate(event: FormEvent) {
    event.preventDefault();

    if (!selectedOrder || updatingStatus) {
      return;
    }

    if (editStatus === selectedOrder.apiStatus) {
      return;
    }

    if (editStatus === "cancelled") {
      if (selectedOrder.apiStatus === "completed") {
        return;
      }
      setCancelConfirmSource("status");
      setCancelConfirmOpen(true);
      return;
    }

    await persistStatusUpdate();
  }

  async function persistStatusUpdate() {
    if (!selectedOrder || updatingStatus || !selectedOrder.shopIsActive) {
      return;
    }

    setUpdatingStatus(true);
    setStatusError("");

    try {
      await updateOrderStatus(selectedOrder.dbId, editStatus);
      const row = await refreshSelectedOrder(selectedOrder.dbId);
      setEditStatus(row.apiStatus);
      setReloadToken((token) => token + 1);
    } catch (err) {
      setStatusError(getErrorMessage(err, language));
    } finally {
      setUpdatingStatus(false);
    }
  }

  async function refreshSelectedOrder(orderId: number) {
    const [detail, paymentsResult] = await Promise.all([
      getOrderDetail(orderId),
      listOrderPayments(orderId, { page: 1, pageSize: 50 }),
    ]);
    const row = mapOrder(detail);
    setSelectedOrder(row);
    initJobEditFromDetail(detail);
    setOrderPayments(paymentsResult.payments);
    initSettlementFromOrder(detail);
    setOrders((prev) =>
      prev.map((item) => (item.dbId === orderId ? row : item)),
    );
    return row;
  }

  async function handleRecordPayment(event: FormEvent) {
    event.preventDefault();

    if (!selectedOrder) {
      return;
    }

    if (!payAmount.trim() || Number(payAmount) <= 0) {
      setPayFieldErrors({ amount: t.amountRequired });
      setPayError("");
      return;
    }

    setPaying(true);
    setPayError("");
    setPayFieldErrors({});

    try {
      await createOrderPayment(selectedOrder.dbId, {
        amount: payAmount,
        method: payMethod,
        reference_number: payReference,
        note: payNote,
      });
      const row = await refreshSelectedOrder(selectedOrder.dbId);
      resetPayForm(row.remainingBalance);
      setReloadToken((token) => token + 1);
    } catch (err) {
      const parsed = parseFieldErrors(err, language);
      setPayFieldErrors(parsed.fields);
      setPayError(parsed.form || "");
    } finally {
      setPaying(false);
    }
  }

  async function handleSaveSettlement(event: FormEvent) {
    event.preventDefault();

    if (!selectedOrder || !selectedOrder.shopIsActive) {
      return;
    }

    setSavingSettlement(true);
    setSettleError("");

    try {
      await updateOrder(selectedOrder.dbId, {
        cash_paid_at: settleCashPaidAt || null,
        cash_paid_amount: settleCashPaidAmount || "0",
        royal_amount: settleRoyalAmount || "0",
        royal_receive_date: settleRoyalReceiveDate || null,
        royal_payment_status: settleRoyalPayStatus,
        royal_receive_amount: settleRoyalReceiveAmount || "0",
      });
      await refreshSelectedOrder(selectedOrder.dbId);
      setReloadToken((token) => token + 1);
    } catch (err) {
      setSettleError(getErrorMessage(err, language));
    } finally {
      setSavingSettlement(false);
    }
  }

  function resetCreateForm() {
    setCreateShopId("");
    setCreateReceiverName("");
    setCreateReceiverPhone("");
    setCreateReceiverPhone2("");
    setCreateReceiverAddress("");
    setCreateReceiverCity(DEFAULT_LOCATION);
    setCreateReceiverTownship(DEFAULT_LOCATION);
    setCreatePickupDate(todayInputValue());
    setCreateDeliveryDate(todayInputValue());
    setCreateOriginalAmount("");
    setCreateDeliveryFee("");
    setCreateRoyalChgs("");
    setCreatePaymentType("cash_paid");
    setCreateChannel("delivery");
    setCreateNote("");
    setCreateParcelPhoto(null);
    setCreateParcelPreview((prev) => {
      if (prev) {
        URL.revokeObjectURL(prev);
      }
      return "";
    });
    setCreateError("");
    setCreateFieldErrors({});
  }

  function validateParcelPhotoFile(file: File): string {
    if (file.size > MAX_PARCEL_PHOTO_BYTES) {
      return t.parcelPhotoTooLarge;
    }
    if (!isAllowedParcelPhoto(file)) {
      return t.parcelPhotoRequiredType;
    }
    return "";
  }

  function onCreateParcelPhotoChange(file: File | null) {
    setCreateParcelPreview((prev) => {
      if (prev) {
        URL.revokeObjectURL(prev);
      }
      return file ? URL.createObjectURL(file) : "";
    });
    setCreateParcelPhoto(file);
  }

  async function openCreate() {
    resetCreateForm();
    setShowCreate(true);
    setLoadingOptions(true);

    try {
      const shopsResult = await listShops({
        page: 1,
        pageSize: 100,
        isActive: true,
      });

      setShopOptions(shopsResult.shops);
    } catch (err) {
      setCreateError(getErrorMessage(err, language));
    } finally {
      setLoadingOptions(false);
    }
  }

  async function openExport() {
    setExportFrom(createdFrom);
    setExportTo(createdTo);
    setExportStatus("All");
    setExportShopId("");
    setExportPaymentType("All");
    setExportChannel("All");
    setExportPaymentStatus("All");
    setExportError("");
    setShowExport(true);
    setExportLoadingShops(true);

    try {
      const shopsResult = await listShops({
        page: 1,
        pageSize: 100,
        isActive: true,
      });
      setShopOptions(shopsResult.shops);
    } catch (err) {
      setExportError(getErrorMessage(err, language));
    } finally {
      setExportLoadingShops(false);
    }
  }

  function closeExport() {
    if (exporting) {
      return;
    }
    setShowExport(false);
    setExportError("");
  }

  async function handleExportConfirm() {
    if (exporting) {
      return;
    }

    setExporting(true);
    setExportError("");

    try {
      const apiStatus = uiStatusToApi(exportStatus);
      await exportOrdersExcel({
        createdFrom: exportFrom.trim() || null,
        createdTo: exportTo.trim() || null,
        status: apiStatus,
        shop: exportShopId ? Number(exportShopId) : null,
        paymentType: exportPaymentType === "All" ? null : exportPaymentType,
        fulfillmentChannel: exportChannel === "All" ? null : exportChannel,
        paymentStatus:
          exportPaymentStatus === "All" ? null : exportPaymentStatus,
      });
      setShowExport(false);
    } catch (err) {
      setExportError(getErrorMessage(err, language) || t.exportError);
    } finally {
      setExporting(false);
    }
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
    if (!createShopId) {
      nextErrors.shop = t.shopRequired;
    }
    if (!createReceiverName.trim()) {
      nextErrors.receiver_name = t.customerRequired;
    }
    if (!createReceiverPhone.trim()) {
      nextErrors.receiver_phone = t.phoneRequired;
    }
    if (createChannel === "delivery" && !createDeliveryDate) {
      nextErrors.delivery_date = t.deliveryDateRequired;
    }
    if (createParcelPhoto) {
      const photoValidationError = validateParcelPhotoFile(createParcelPhoto);
      if (photoValidationError) {
        nextErrors.parcel_photo = photoValidationError;
      }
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
      const created = await createOrder({
        shop: Number(createShopId),
        receiver_name: createReceiverName,
        receiver_phone: createReceiverPhone,
        receiver_phone2: createReceiverPhone2 || undefined,
        receiver_address: createReceiverAddress || undefined,
        receiver_city: createReceiverCity || DEFAULT_LOCATION,
        receiver_township: createReceiverTownship || DEFAULT_LOCATION,
        pickup_date: createPickupDate || undefined,
        delivery_date:
          createChannel === "delivery" ? createDeliveryDate || null : null,
        original_amount: createOriginalAmount || "0",
        delivery_fee: createDeliveryFee || "0",
        royal_amount:
          createChannel === "royal" ? createRoyalChgs || "0" : undefined,
        payment_type: createPaymentType,
        fulfillment_channel: createChannel,
        note: createNote,
      });

      if (createParcelPhoto) {
        await uploadOrderParcelPhoto(created.dbId, createParcelPhoto);
      }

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
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="mb-2 text-sm font-medium text-neutral-500">
                <Link href="/" className="hover:text-orange-600">
                  {t.dashboard}
                </Link>
                <span className="mx-2">/</span>
                <span className="text-neutral-800">{t.title}</span>
              </div>

              <div className="flex flex-wrap items-baseline gap-3">
                <h1 className="text-2xl font-bold text-neutral-950">
                  {t.title}
                </h1>
                {dateRangeLabel ? (
                  <span className="text-lg font-bold text-orange-600">
                    {dateRangeLabel}
                  </span>
                ) : null}
              </div>

              <p className="mt-1 text-sm text-neutral-600">{t.description}</p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <DateRangeFilter
                createdFrom={createdFrom}
                createdTo={createdTo}
                fromLabel={globalT.common.dateFrom}
                toLabel={globalT.common.dateTo}
                onCreatedFromChange={(value) => {
                  setCreatedFrom(value);
                  setCurrentPage(1);
                }}
                onCreatedToChange={(value) => {
                  setCreatedTo(value);
                  setCurrentPage(1);
                }}
              />

              <button
                type="button"
                onClick={() => void openExport()}
                className="flex items-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 py-3 text-sm font-semibold text-neutral-800 shadow-sm transition hover:bg-neutral-50"
              >
                <Download size={18} />
                {t.export}
              </button>

              {canWrite && (
                <button
                  type="button"
                  onClick={() => void openCreate()}
                  className="flex items-center gap-2 rounded-xl bg-orange-500 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-orange-600"
                >
                  <Plus size={18} />
                  {t.create}
                </button>
              )}
            </div>
          </div>

          <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-neutral-200 bg-white p-5">
              <p className="text-sm font-medium text-neutral-600">{t.total}</p>
              <p className="mt-3 text-2xl font-bold text-neutral-950">
                {totalCount.toLocaleString()}
              </p>
            </div>

            <div className="rounded-2xl border border-neutral-200 bg-white p-5">
              <p className="text-sm font-medium text-neutral-600">
                {t.pending}
              </p>
              <p className="mt-3 text-2xl font-bold text-neutral-950">
                {pendingCount.toLocaleString()}
              </p>
            </div>

            <div className="rounded-2xl border border-neutral-200 bg-white p-5">
              <p className="text-sm font-medium text-neutral-600">
                {t.revenue}
              </p>
              <p className="mt-3 text-2xl font-bold text-neutral-950">
                {totalCollectAmount == null
                  ? "—"
                  : formatMoney(totalCollectAmount)}
                <span className="ml-2 text-sm font-semibold text-neutral-600">
                  MMK
                </span>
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
                <div className="flex items-center gap-2 rounded-xl border border-neutral-300 bg-white px-3 py-2.5">
                  <Search size={17} className="shrink-0 text-neutral-500" />

                  <input
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    placeholder={t.search}
                    className="w-36 bg-transparent text-sm text-neutral-900 outline-none placeholder:text-neutral-400 sm:w-52"
                  />
                </div>

                <div className="flex items-center gap-2 rounded-xl border border-neutral-300 bg-white px-3">
                  <Filter size={16} className="text-neutral-500" />

                  <select
                    value={status}
                    onChange={(e) => {
                      setStatus(parseUiStatusFromQuery(e.target.value));
                      setCurrentPage(1);
                    }}
                    className="bg-transparent py-2.5 text-sm font-medium text-neutral-800 outline-none"
                  >
                    <option value="All">{t.allStatus}</option>
                    <option value="Pending">{t.pendingLabel}</option>
                    <option value="Confirmed">{t.confirmedLabel}</option>
                    <option value="Processing">{t.processing}</option>
                    <option value="Shipping">{t.shipping}</option>
                    <option value="Completed">{t.completed}</option>
                    <option value="Cancelled">{t.cancelled}</option>
                  </select>

                  <ChevronDown size={14} className="text-neutral-500" />
                </div>

                <div className="flex items-center gap-2 rounded-xl border border-neutral-300 bg-white px-3">
                  <Filter size={16} className="text-neutral-500" />

                  <select
                    value={channelFilter}
                    onChange={(e) => {
                      setChannelFilter(
                        e.target.value as "All" | ApiFulfillmentChannel,
                      );
                      setCurrentPage(1);
                    }}
                    aria-label={t.channel}
                    className="bg-transparent py-2.5 text-sm font-medium text-neutral-800 outline-none"
                  >
                    <option value="All">{t.allChannels}</option>
                    <option value="delivery">{t.channelDelivery}</option>
                    <option value="royal">{t.channelRoyal}</option>
                    <option value="freelance">{t.channelFreelance}</option>
                    <option value="gate">{t.channelGate}</option>
                    <option value="not_delivery">{t.channelNotDelivery}</option>
                    <option value="return">{t.channelReturn}</option>
                  </select>

                  <ChevronDown size={14} className="text-neutral-500" />
                </div>

                <div className="flex items-center gap-2 rounded-xl border border-neutral-300 bg-white px-3">
                  <Filter size={16} className="text-neutral-500" />

                  <select
                    value={paymentTypeFilter}
                    onChange={(e) => {
                      setPaymentTypeFilter(
                        e.target.value as "All" | ApiOrderPaymentType,
                      );
                      setCurrentPage(1);
                    }}
                    aria-label={t.paymentType}
                    className="bg-transparent py-2.5 text-sm font-medium text-neutral-800 outline-none"
                  >
                    <option value="All">{t.allPaymentTypes}</option>
                    <option value="cash_paid">{t.cashPaid}</option>
                    <option value="deli_chgs_only">{t.deliChgsOnly}</option>
                    <option value="package_only">{t.packageOnly}</option>
                  </select>

                  <ChevronDown size={14} className="text-neutral-500" />
                </div>
              </div>
            </div>

            <div
              className={`w-full overflow-x-auto ${loading ? "opacity-60" : ""}`}
            >
              <table className="w-full min-w-[1520px] text-left text-sm">
                <thead className="bg-neutral-50">
                  <tr className="border-b border-neutral-200">
                    <th className="px-5 py-4 text-xs font-bold uppercase tracking-wide text-neutral-600">
                      {t.orderId}
                    </th>
                    <th className="px-5 py-4 text-xs font-bold uppercase tracking-wide text-neutral-600">
                      {t.shop}
                    </th>
                    <th className="px-5 py-4 text-xs font-bold uppercase tracking-wide text-neutral-600">
                      {t.customer}
                    </th>
                    <th className="px-5 py-4 text-xs font-bold uppercase tracking-wide text-neutral-600">
                      {t.phone}
                    </th>
                    <th className="px-5 py-4 text-xs font-bold uppercase tracking-wide text-neutral-600">
                      {t.address}
                    </th>
                    <th className="px-5 py-4 text-xs font-bold uppercase tracking-wide text-neutral-600">
                      {t.pickupDate}
                    </th>
                    <th className="px-5 py-4 text-xs font-bold uppercase tracking-wide text-neutral-600">
                      {t.original}
                    </th>
                    <th className="px-5 py-4 text-xs font-bold uppercase tracking-wide text-neutral-600">
                      {t.deliveryFee}
                    </th>
                    <th className="px-5 py-4 text-xs font-bold uppercase tracking-wide text-neutral-600">
                      {t.amount}
                    </th>
                    <th className="px-5 py-4 text-xs font-bold uppercase tracking-wide text-neutral-600">
                      {t.channel}
                    </th>
                    <th className="px-5 py-4 text-xs font-bold uppercase tracking-wide text-neutral-600">
                      {t.paymentType}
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
                  {orders.map((order) => (
                    <tr
                      key={order.id}
                      className="transition-colors hover:bg-orange-50/40"
                    >
                      <td className="whitespace-nowrap px-5 py-5">
                        <button
                          type="button"
                          onClick={() => void openOrderDetail(order)}
                          className="font-bold tracking-wide text-orange-700 transition hover:text-orange-800 hover:underline"
                        >
                          {order.id}
                        </button>
                      </td>

                      <td className="px-5 py-5 font-semibold text-neutral-950">
                        {order.shop}
                      </td>

                      <td className="px-5 py-5 font-semibold text-neutral-950">
                        {order.customer}
                      </td>

                      <td className="whitespace-nowrap px-5 py-5 font-medium text-neutral-700">
                        <div className="flex flex-col gap-0.5">
                          <span>{order.phone}</span>
                          {order.phone2 !== "—" ? (
                            <span className="text-neutral-500">
                              {order.phone2}
                            </span>
                          ) : null}
                        </div>
                      </td>

                      <td className="max-w-[220px] px-5 py-5 font-medium text-neutral-700">
                        <span className="group relative block max-w-full">
                          <span className="line-clamp-2 cursor-default">
                            {formatReceiverLocation(
                              order.address,
                              displayLocationName(order.township, language),
                              displayLocationName(order.city, language),
                            )}
                          </span>
                          {formatReceiverLocation(
                            order.address,
                            displayLocationName(order.township, language),
                            displayLocationName(order.city, language),
                          ) !== "—" ? (
                            <span
                              role="tooltip"
                              className="pointer-events-none absolute bottom-full left-0 z-20 mb-2 hidden w-max max-w-[280px] rounded-lg border border-orange-400 bg-white px-3 py-2 text-xs font-medium leading-relaxed text-neutral-800 shadow-[0_8px_24px_rgba(249,115,22,0.18)] group-hover:block"
                            >
                              {formatReceiverLocation(
                                order.address,
                                displayLocationName(order.township, language),
                                displayLocationName(order.city, language),
                              )}
                            </span>
                          ) : null}
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-5 py-5 font-medium text-neutral-700">
                        {order.pickupDate}
                      </td>

                      <td className="whitespace-nowrap px-5 py-5 font-bold tabular-nums text-neutral-950">
                        {formatMoney(order.originalAmount)}
                      </td>

                      <td className="whitespace-nowrap px-5 py-5 font-bold tabular-nums text-neutral-950">
                        {formatMoney(order.deliveryFee)}
                      </td>

                      <td className="whitespace-nowrap px-5 py-5">
                        <span className="font-bold tabular-nums text-neutral-950">
                          {formatMoney(order.amount)}
                        </span>
                        <span className="ml-1 text-xs font-semibold text-neutral-600">
                          MMK
                        </span>
                      </td>

                      <td className="px-5 py-5 text-neutral-800">
                        {channelLabel(order.channel)}
                      </td>

                      <td className="whitespace-nowrap px-5 py-5 text-neutral-800">
                        {paymentTypeLabel(order.paymentType)}
                      </td>

                      <td className="px-5 py-5">
                        <Badge
                          value={order.status}
                          label={statusLabel(order.status)}
                        />
                      </td>

                      <td className="px-5 py-5 text-center">
                        <button
                          type="button"
                          onClick={() => void openOrderDetail(order)}
                          aria-label={`View ${order.id}`}
                          className="inline-flex rounded-lg p-2 text-neutral-600 transition hover:bg-orange-100 hover:text-orange-700"
                        >
                          <Eye size={18} />
                        </button>
                      </td>
                    </tr>
                  ))}

                  {!loading && orders.length === 0 && (
                    <tr>
                      <td
                        colSpan={13}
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

      {selectedOrder && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4"
          onClick={closeOrderDetail}
        >
          <div
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-lg font-bold text-neutral-950">{t.detail}</h2>
              <button
                type="button"
                onClick={closeOrderDetail}
                disabled={
                  paying ||
                  savingSettlement ||
                  updatingStatus ||
                  uploadingPhoto ||
                  savingJob
                }
                className="rounded-lg p-2 text-neutral-500 hover:bg-neutral-100 disabled:opacity-40"
                aria-label="Close"
              >
                <X size={20} />
              </button>
            </div>

            <div className="mb-5">
              <p className="text-xl font-bold text-neutral-950">
                {selectedOrder.id}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <Badge
                  value={selectedOrder.status}
                  label={statusLabel(selectedOrder.status)}
                />
                <Badge
                  value={selectedOrder.payment}
                  label={statusLabel(selectedOrder.payment)}
                />
              </div>
              {detailLoading ? (
                <p className="mt-2 text-xs text-neutral-500">{t.loading}</p>
              ) : null}
            </div>

            <div className="space-y-4 text-sm">
              {canMutateSelectedOrder ? (
                <form
                  className="space-y-4 border-b border-neutral-100 pb-4"
                  onSubmit={handleSaveJobDetails}
                >
                  <p className="font-semibold text-neutral-950">{t.editJob}</p>

                  <div>
                    <label className="mb-1 block text-neutral-500">
                      {t.status}
                    </label>
                    <select
                      value={editStatus}
                      disabled={savingJob || detailLoading}
                      onChange={(e) =>
                        setEditStatus(e.target.value as ApiOrderStatus)
                      }
                      aria-label={t.updateStatus}
                      className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2.5 text-sm text-neutral-900 outline-none focus:border-orange-400"
                    >
                      {ALL_ORDER_STATUSES.filter(
                        (statusValue) =>
                          !(
                            selectedOrder.apiStatus === "completed" &&
                            statusValue === "cancelled"
                          ),
                      ).map((statusValue) => (
                        <option key={statusValue} value={statusValue}>
                          {apiStatusLabel(statusValue)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-neutral-500">
                      {t.shop}
                    </label>
                    <select
                      value={editShopId}
                      disabled={savingJob || detailLoading}
                      onChange={(e) => {
                        setEditShopId(e.target.value);
                        setEditFieldErrors((prev) => clearFieldError(prev, "shop"));
                      }}
                      className={fieldErrorClass(
                        "w-full rounded-xl border border-neutral-300 bg-white px-3 py-2.5 text-sm text-neutral-900 outline-none focus:border-orange-400",
                        Boolean(editFieldErrors.shop),
                      )}
                    >
                      <option value="">{t.selectShop}</option>
                      {shopOptions.map((shop) => (
                        <option key={shop.id} value={shop.id}>
                          {shop.name}
                        </option>
                      ))}
                    </select>
                    {editFieldErrors.shop ? (
                      <p className="mt-1 text-sm text-red-600">{editFieldErrors.shop}</p>
                    ) : null}
                  </div>

                  <div>
                    <label className="mb-1 block text-neutral-500">
                      {t.receiverName}
                    </label>
                    <input
                      value={editReceiverName}
                      onChange={(e) => {
                        setEditReceiverName(e.target.value);
                        setEditFieldErrors((prev) =>
                          clearFieldError(prev, "receiver_name"),
                        );
                      }}
                      disabled={savingJob || detailLoading}
                      className={fieldErrorClass(
                        "w-full rounded-xl border border-neutral-300 px-3 py-2.5 text-sm text-neutral-900 outline-none focus:border-orange-400",
                        Boolean(editFieldErrors.receiver_name),
                      )}
                    />
                    {editFieldErrors.receiver_name ? (
                      <p className="mt-1 text-sm text-red-600">
                        {editFieldErrors.receiver_name}
                      </p>
                    ) : null}
                  </div>

                  <div>
                    <label className="mb-1 block text-neutral-500">
                      {t.receiverPhone}
                    </label>
                    <input
                      value={editReceiverPhone}
                      onChange={(e) => {
                        setEditReceiverPhone(e.target.value);
                        setEditFieldErrors((prev) =>
                          clearFieldError(prev, "receiver_phone"),
                        );
                      }}
                      disabled={savingJob || detailLoading}
                      inputMode="tel"
                      className={fieldErrorClass(
                        "w-full rounded-xl border border-neutral-300 px-3 py-2.5 text-sm text-neutral-900 outline-none focus:border-orange-400",
                        Boolean(editFieldErrors.receiver_phone),
                      )}
                    />
                    {editFieldErrors.receiver_phone ? (
                      <p className="mt-1 text-sm text-red-600">
                        {editFieldErrors.receiver_phone}
                      </p>
                    ) : null}
                  </div>

                  <div>
                    <label className="mb-1 block text-neutral-500">
                      {t.receiverPhone2}
                    </label>
                    <input
                      value={editReceiverPhone2}
                      onChange={(e) => setEditReceiverPhone2(e.target.value)}
                      disabled={savingJob || detailLoading}
                      inputMode="tel"
                      className="w-full rounded-xl border border-neutral-300 px-3 py-2.5 text-sm text-neutral-900 outline-none focus:border-orange-400"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-neutral-500">
                      {t.receiverAddress}
                    </label>
                    <textarea
                      value={editReceiverAddress}
                      onChange={(e) => setEditReceiverAddress(e.target.value)}
                      disabled={savingJob || detailLoading}
                      rows={3}
                      className="w-full resize-y rounded-xl border border-neutral-300 px-3 py-2.5 text-sm text-neutral-900 outline-none focus:border-orange-400"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-neutral-500">
                        {t.receiverCity}
                      </label>
                      <SearchableSelect
                        value={editReceiverCity}
                        options={cityOptions(editReceiverCity)}
                        placeholder={t.searchLocation}
                        emptyMessage={t.noLocationMatches}
                        getOptionLabel={(option) =>
                          displayLocationName(option, language)
                        }
                        aria-label={t.receiverCity}
                        disabled={savingJob || detailLoading}
                        onChange={(nextCity) => {
                          setEditReceiverCity(nextCity);
                          const nextTownships = townshipsForCity(nextCity);
                          if (!nextTownships.includes(editReceiverTownship)) {
                            setEditReceiverTownship(defaultTownshipForCity(nextCity));
                          }
                        }}
                        className="w-full rounded-xl border border-neutral-300 px-3 py-2.5 text-sm text-neutral-900 outline-none focus:border-orange-400"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-neutral-500">
                        {t.receiverTownship}
                      </label>
                      <SearchableSelect
                        value={editReceiverTownship}
                        options={townshipsForCity(
                          editReceiverCity,
                          editReceiverTownship,
                        )}
                        placeholder={t.searchLocation}
                        emptyMessage={t.noLocationMatches}
                        getOptionLabel={(option) =>
                          displayLocationName(option, language)
                        }
                        aria-label={t.receiverTownship}
                        disabled={savingJob || detailLoading}
                        onChange={setEditReceiverTownship}
                        className="w-full rounded-xl border border-neutral-300 px-3 py-2.5 text-sm text-neutral-900 outline-none focus:border-orange-400"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-neutral-500">
                      {t.pickupDate}
                    </label>
                    <input
                      type="date"
                      value={editPickupDate}
                      onChange={(e) => setEditPickupDate(e.target.value)}
                      disabled={savingJob || detailLoading}
                      className="w-full rounded-xl border border-neutral-300 px-3 py-2.5 text-sm text-neutral-900 outline-none focus:border-orange-400"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-neutral-500">
                        {t.paymentType}
                      </label>
                      <select
                        value={editPaymentType}
                        onChange={(e) =>
                          setEditPaymentType(
                            e.target.value as ApiOrderPaymentType,
                          )
                        }
                        disabled={savingJob || detailLoading}
                        className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2.5 text-sm text-neutral-900 outline-none focus:border-orange-400"
                      >
                        <option value="cash_paid">{t.cashPaid}</option>
                        <option value="deli_chgs_only">{t.deliChgsOnly}</option>
                        <option value="package_only">{t.packageOnly}</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-neutral-500">
                        {t.channel}
                      </label>
                      <select
                        value={editChannel}
                        onChange={(e) => {
                          const next = e.target
                            .value as ApiFulfillmentChannel;
                          setEditChannel(next);
                          if (next === "delivery" && !editDeliveryDate) {
                            setEditDeliveryDate(todayInputValue());
                          }
                        }}
                        disabled={savingJob || detailLoading}
                        className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2.5 text-sm text-neutral-900 outline-none focus:border-orange-400"
                      >
                        <option value="delivery">{t.channelDelivery}</option>
                        <option value="royal">{t.channelRoyal}</option>
                        <option value="freelance">{t.channelFreelance}</option>
                        <option value="gate">{t.channelGate}</option>
                        <option value="not_delivery">
                          {t.channelNotDelivery}
                        </option>
                        <option value="return">{t.channelReturn}</option>
                      </select>
                    </div>
                  </div>

                  {editChannel === "delivery" ? (
                    <div>
                      <label className="mb-1 block text-neutral-500">
                        {t.deliveryDate}
                      </label>
                      <input
                        type="date"
                        value={editDeliveryDate}
                        onChange={(e) => {
                          setEditDeliveryDate(e.target.value);
                          setEditFieldErrors((prev) =>
                            clearFieldError(prev, "delivery_date"),
                          );
                        }}
                        disabled={savingJob || detailLoading}
                        required
                        className={fieldErrorClass(
                          "w-full rounded-xl border border-neutral-300 px-3 py-2.5 text-sm text-neutral-900 outline-none focus:border-orange-400",
                          Boolean(editFieldErrors.delivery_date),
                        )}
                      />
                      {editFieldErrors.delivery_date ? (
                        <p className="mt-1 text-sm text-red-600">
                          {editFieldErrors.delivery_date}
                        </p>
                      ) : null}
                    </div>
                  ) : null}

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-neutral-500">
                        {t.original}
                      </label>
                      <input
                        value={editOriginalAmount}
                        onChange={(e) => setEditOriginalAmount(e.target.value)}
                        disabled={savingJob || detailLoading}
                        inputMode="decimal"
                        placeholder="0"
                        className="w-full rounded-xl border border-neutral-300 px-3 py-2.5 text-sm text-neutral-900 outline-none focus:border-orange-400"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-neutral-500">
                        {t.deliveryFee}
                      </label>
                      <input
                        value={editDeliveryFee}
                        onChange={(e) => setEditDeliveryFee(e.target.value)}
                        disabled={savingJob || detailLoading}
                        inputMode="decimal"
                        placeholder="0"
                        className="w-full rounded-xl border border-neutral-300 px-3 py-2.5 text-sm text-neutral-900 outline-none focus:border-orange-400"
                      />
                    </div>
                  </div>

                  {editChannel === "royal" ? (
                    <div>
                      <label className="mb-1 block text-neutral-500">
                        {t.royalChgs}
                      </label>
                      <input
                        value={editRoyalChgs}
                        onChange={(e) => setEditRoyalChgs(e.target.value)}
                        disabled={savingJob || detailLoading}
                        inputMode="decimal"
                        placeholder="0"
                        aria-label={t.royalChgs}
                        className="w-full rounded-xl border border-neutral-300 px-3 py-2.5 text-sm text-neutral-900 outline-none focus:border-orange-400"
                      />
                    </div>
                  ) : null}

                  <p className="text-sm text-neutral-600">
                    {t.amount}:{" "}
                    <span className="font-semibold text-neutral-950">
                      {formatMoney(
                        Number(editOriginalAmount || 0) +
                          Number(editDeliveryFee || 0),
                      )}{" "}
                      MMK
                    </span>
                  </p>

                  <div>
                    <label className="mb-1 block text-neutral-500">
                      {t.note}
                    </label>
                    <textarea
                      value={editNote}
                      onChange={(e) => setEditNote(e.target.value)}
                      disabled={savingJob || detailLoading}
                      rows={3}
                      className="w-full resize-y rounded-xl border border-neutral-300 px-3 py-2.5 text-sm text-neutral-900 outline-none focus:border-orange-400"
                    />
                  </div>

                  {editJobError ? (
                    <p className="text-sm text-red-600">{editJobError}</p>
                  ) : null}

                  <button
                    type="submit"
                    disabled={savingJob || detailLoading}
                    className="w-full rounded-xl bg-orange-500 px-4 py-3 text-sm font-semibold text-white hover:bg-orange-600 disabled:opacity-40"
                  >
                    {savingJob ? t.savingJob : t.saveJob}
                  </button>
                </form>
              ) : (
                <>
                  {canEditOrder && !selectedOrder.shopIsActive ? (
                    <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                      {t.inactiveShopLocked}
                    </p>
                  ) : null}
                  <div>
                    <p className="mb-1 text-neutral-500">{t.shop}</p>
                    <p className="flex items-center gap-2 font-semibold text-neutral-900">
                      <Store size={15} />
                      {selectedOrder.shop}
                    </p>
                  </div>

                  <div>
                    <p className="mb-1 text-neutral-500">{t.customer}</p>
                    <p className="flex items-center gap-2 font-semibold text-neutral-900">
                      <User size={15} />
                      {selectedOrder.customer}
                    </p>
                  </div>

                  <div>
                    <p className="mb-1 text-neutral-500">{t.phone}</p>
                    <p className="flex items-center gap-2 font-semibold text-neutral-900">
                      <Phone size={15} />
                      {selectedOrder.phone}
                    </p>
                  </div>

                  <div>
                    <p className="mb-1 text-neutral-500">{t.phone2}</p>
                    <p className="font-semibold text-neutral-900">
                      {selectedOrder.phone2}
                    </p>
                  </div>

                  <div>
                    <p className="mb-1 text-neutral-500">{t.address}</p>
                    <p className="flex items-center gap-2 font-semibold text-neutral-900">
                      <MapPin size={15} />
                      {selectedOrder.address}
                    </p>
                  </div>

                  <div>
                    <p className="mb-1 text-neutral-500">{t.city}</p>
                    <p className="font-semibold text-neutral-900">
                      {displayLocationName(selectedOrder.city, language)}
                    </p>
                  </div>

                  <div>
                    <p className="mb-1 text-neutral-500">{t.township}</p>
                    <p className="font-semibold text-neutral-900">
                      {displayLocationName(selectedOrder.township, language)}
                    </p>
                  </div>

                  <div>
                    <p className="mb-1 text-neutral-500">{t.pickupDate}</p>
                    <p className="flex items-center gap-2 font-semibold text-neutral-900">
                      <CalendarDays size={15} />
                      {selectedOrder.pickupDate}
                    </p>
                  </div>

                  {selectedOrder.channel === "delivery" ? (
                    <div>
                      <p className="mb-1 text-neutral-500">{t.deliveryDate}</p>
                      <p className="flex items-center gap-2 font-semibold text-neutral-900">
                        <CalendarDays size={15} />
                        {selectedOrder.deliveryDate}
                      </p>
                    </div>
                  ) : null}

                  <div>
                    <p className="mb-1 text-neutral-500">{t.channel}</p>
                    <p className="flex items-center gap-2 font-semibold text-neutral-900">
                      <Truck size={15} />
                      {channelLabel(selectedOrder.channel)}
                    </p>
                  </div>

                  <div>
                    <p className="mb-1 text-neutral-500">{t.paymentType}</p>
                    <p className="flex items-center gap-2 font-semibold text-neutral-900">
                      <CreditCard size={15} />
                      {paymentTypeLabel(selectedOrder.paymentType)}
                    </p>
                  </div>

                  <div className="grid grid-cols-3 gap-3 border-t border-neutral-100 pt-4">
                    <div>
                      <p className="text-xs text-neutral-500">{t.original}</p>
                      <p className="mt-1 font-bold text-neutral-950">
                        {formatMoney(selectedOrder.originalAmount)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-neutral-500">
                        {t.deliveryFee}
                      </p>
                      <p className="mt-1 font-bold text-neutral-950">
                        {formatMoney(selectedOrder.deliveryFee)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-neutral-500">{t.amount}</p>
                      <p className="mt-1 font-bold text-neutral-950">
                        {formatMoney(selectedOrder.amount)} MMK
                      </p>
                    </div>
                  </div>
                </>
              )}

              {/* Parcel photo UI temporarily hidden
              <div>
                <p className="mb-1 text-neutral-500">{t.parcelPhoto}</p>
                {selectedOrder.parcelPhoto ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={selectedOrder.parcelPhoto}
                    alt={t.parcelPhoto}
                    className="mt-1 max-h-48 rounded-xl border border-neutral-200 object-cover"
                  />
                ) : (
                  <p className="text-sm text-neutral-500">{t.noParcelPhoto}</p>
                )}
                {canEditOrder ? (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <label className="cursor-pointer rounded-lg bg-orange-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-orange-600">
                      {uploadingPhoto
                        ? t.uploadingPhoto
                        : selectedOrder.parcelPhoto
                          ? t.replacePhoto
                          : t.choosePhoto}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        disabled={uploadingPhoto || detailLoading}
                        aria-label={t.parcelPhoto}
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0] ?? null;
                          e.target.value = "";
                          void handleDetailParcelPhotoChange(file);
                        }}
                      />
                    </label>
                    {selectedOrder.parcelPhoto ? (
                      <button
                        type="button"
                        disabled={uploadingPhoto || detailLoading}
                        onClick={() => void handleRemoveParcelPhoto()}
                        className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-40"
                      >
                        {t.removePhoto}
                      </button>
                    ) : null}
                  </div>
                ) : null}
                {photoError ? (
                  <p className="mt-2 text-xs text-red-600">{photoError}</p>
                ) : null}
              </div>
              */}

              <div className="grid grid-cols-2 gap-3 border-t border-neutral-100 pt-4">
                <div>
                  <p className="text-xs text-neutral-500">{t.paidAmount}</p>
                  <p className="mt-1 font-bold text-neutral-950">
                    {formatMoney(selectedOrder.totalPaid)} MMK
                  </p>
                </div>
                <div>
                  <p className="text-xs text-neutral-500">{t.remaining}</p>
                  <p className="mt-1 font-bold text-neutral-950">
                    {formatMoney(selectedOrder.remainingBalance)} MMK
                  </p>
                </div>
              </div>

              <div className="border-t border-neutral-100 pt-4">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <p className="font-semibold text-neutral-950">
                    {t.paymentHistory}
                  </p>
                  {canWrite &&
                    selectedOrder.status !== "Cancelled" &&
                    selectedOrder.remainingBalance > 0 &&
                    !showPayForm && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowPayForm(true);
                          setPayAmount(String(selectedOrder.remainingBalance));
                          setPayError("");
                        }}
                        className="rounded-lg bg-orange-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-orange-600"
                      >
                        {t.recordPayment}
                      </button>
                    )}
                </div>

                {orderPayments.length === 0 ? (
                  <p className="text-neutral-500">{t.noPayments}</p>
                ) : (
                  <ul className="space-y-2">
                    {orderPayments.map((payment) => (
                      <li
                        key={payment.id}
                        className="rounded-xl border border-neutral-200 px-3 py-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-neutral-950">
                            {formatMoney(Number(payment.amount))} MMK
                          </span>
                          <span className="text-xs text-neutral-500">
                            {payMethodLabel(payment.method)}
                          </span>
                        </div>
                        {payment.reference_number ? (
                          <p className="mt-1 text-xs text-neutral-500">
                            {payment.reference_number}
                          </p>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                )}

                {showPayForm && (
                  <form
                    className="mt-4 space-y-3 rounded-xl border border-neutral-200 p-3"
                    onSubmit={handleRecordPayment}
                  >
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="mb-1 block text-xs text-neutral-500">
                          {t.payAmount}
                        </label>
                        <input
                          value={payAmount}
                          onChange={(e) => {
                            setPayAmount(e.target.value);
                            setPayFieldErrors((prev) =>
                              clearFieldError(prev, "amount"),
                            );
                          }}
                          disabled={paying}
                          inputMode="decimal"
                          className={fieldErrorClass(
                            "w-full rounded-xl border border-neutral-300 px-3 py-2 text-sm text-neutral-900 outline-none focus:border-orange-400",
                            Boolean(payFieldErrors.amount),
                          )}
                        />
                        {payFieldErrors.amount ? (
                          <p className="mt-1 text-sm text-red-600">
                            {payFieldErrors.amount}
                          </p>
                        ) : null}
                      </div>
                      <div>
                        <label className="mb-1 block text-xs text-neutral-500">
                          {t.payMethod}
                        </label>
                        <select
                          value={payMethod}
                          onChange={(e) =>
                            setPayMethod(e.target.value as ApiPaymentMethod)
                          }
                          disabled={paying}
                          className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 outline-none focus:border-orange-400"
                        >
                          <option value="cash">{t.cash}</option>
                          <option value="kpay">{t.kpay}</option>
                          <option value="aya_pay">{t.ayaPay}</option>
                        </select>
                      </div>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs text-neutral-500">
                        {t.payReference}
                      </label>
                      <input
                        value={payReference}
                        onChange={(e) => setPayReference(e.target.value)}
                        disabled={paying}
                        className="w-full rounded-xl border border-neutral-300 px-3 py-2 text-sm text-neutral-900 outline-none focus:border-orange-400"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs text-neutral-500">
                        {t.payNote}
                      </label>
                      <input
                        value={payNote}
                        onChange={(e) => setPayNote(e.target.value)}
                        disabled={paying}
                        className="w-full rounded-xl border border-neutral-300 px-3 py-2 text-sm text-neutral-900 outline-none focus:border-orange-400"
                      />
                    </div>
                    {payError ? (
                      <p className="text-sm text-red-600">{payError}</p>
                    ) : null}
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={paying}
                        onClick={() =>
                          resetPayForm(selectedOrder.remainingBalance)
                        }
                        className="flex-1 rounded-xl border border-neutral-300 px-3 py-2 text-sm font-semibold text-neutral-800 disabled:opacity-40"
                      >
                        {t.cancel}
                      </button>
                      <button
                        type="submit"
                        disabled={paying}
                        className="flex-1 rounded-xl bg-orange-500 px-3 py-2 text-sm font-semibold text-white hover:bg-orange-600 disabled:opacity-40"
                      >
                        {paying ? t.paying : t.paySave}
                      </button>
                    </div>
                  </form>
                )}
              </div>

              {canMutateSelectedOrder && (
                <form
                  className="space-y-4 border-t border-neutral-100 pt-4"
                  onSubmit={handleSaveSettlement}
                >
                  <p className="flex items-center gap-2 font-semibold text-neutral-950">
                    <Wallet size={15} />
                    {t.settlement}
                  </p>

                  <div className="space-y-3 rounded-xl border border-neutral-200 p-3">
                    <p className="text-xs font-semibold uppercase text-neutral-500">
                      {t.cashPaidToShop}
                    </p>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="mb-1 block text-xs text-neutral-500">
                          {t.cashPaidDate}
                        </label>
                        <input
                          type="date"
                          value={settleCashPaidAt}
                          onChange={(e) => setSettleCashPaidAt(e.target.value)}
                          disabled={savingSettlement}
                          className="w-full rounded-xl border border-neutral-300 px-3 py-2 text-sm text-neutral-900 outline-none focus:border-orange-400"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs text-neutral-500">
                          {t.cashPaidAmt}
                        </label>
                        <input
                          value={settleCashPaidAmount}
                          onChange={(e) =>
                            setSettleCashPaidAmount(e.target.value)
                          }
                          disabled={savingSettlement}
                          inputMode="decimal"
                          placeholder="0"
                          className="w-full rounded-xl border border-neutral-300 px-3 py-2 text-sm text-neutral-900 outline-none focus:border-orange-400"
                        />
                      </div>
                    </div>
                  </div>

                  {(selectedOrder.channel === "royal" ||
                    selectedOrder.royalAmount > 0 ||
                    selectedOrder.royalReceiveAmount > 0 ||
                    settleRoyalAmount ||
                    settleRoyalReceiveDate ||
                    settleRoyalPayStatus) && (
                    <div className="space-y-3 rounded-xl border border-neutral-200 p-3">
                      <p className="text-xs font-semibold uppercase text-neutral-500">
                        {t.royalSettlement}
                      </p>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="mb-1 block text-xs text-neutral-500">
                            {t.royalAmount}
                          </label>
                          <input
                            value={settleRoyalAmount}
                            onChange={(e) =>
                              setSettleRoyalAmount(e.target.value)
                            }
                            disabled={savingSettlement}
                            inputMode="decimal"
                            placeholder="0"
                            className="w-full rounded-xl border border-neutral-300 px-3 py-2 text-sm text-neutral-900 outline-none focus:border-orange-400"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs text-neutral-500">
                            {t.royalReceiveDate}
                          </label>
                          <input
                            type="date"
                            value={settleRoyalReceiveDate}
                            onChange={(e) =>
                              setSettleRoyalReceiveDate(e.target.value)
                            }
                            disabled={savingSettlement}
                            className="w-full rounded-xl border border-neutral-300 px-3 py-2 text-sm text-neutral-900 outline-none focus:border-orange-400"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs text-neutral-500">
                            {t.royalPayStatus}
                          </label>
                          <input
                            value={settleRoyalPayStatus}
                            onChange={(e) =>
                              setSettleRoyalPayStatus(e.target.value)
                            }
                            disabled={savingSettlement}
                            className="w-full rounded-xl border border-neutral-300 px-3 py-2 text-sm text-neutral-900 outline-none focus:border-orange-400"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs text-neutral-500">
                            {t.royalReceiveAmt}
                          </label>
                          <input
                            value={settleRoyalReceiveAmount}
                            onChange={(e) =>
                              setSettleRoyalReceiveAmount(e.target.value)
                            }
                            disabled={savingSettlement}
                            inputMode="decimal"
                            placeholder="0"
                            className="w-full rounded-xl border border-neutral-300 px-3 py-2 text-sm text-neutral-900 outline-none focus:border-orange-400"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {settleError ? (
                    <p className="text-sm text-neutral-600">{settleError}</p>
                  ) : null}

                  <button
                    type="submit"
                    disabled={savingSettlement}
                    className="w-full rounded-xl bg-orange-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-orange-600 disabled:opacity-40"
                  >
                    {savingSettlement ? t.savingSettlement : t.saveSettlement}
                  </button>
                </form>
              )}

              <div>
                <p className="mb-1 text-neutral-500">{t.note}</p>
                <p className="font-semibold text-neutral-900">
                  {selectedOrder.note || t.noNote}
                </p>
              </div>
            </div>

            {statusError ? (
              <p className="mt-4 text-sm font-medium text-red-600">
                {statusError}
              </p>
            ) : null}

            <div className="mt-6 flex flex-col gap-2 sm:flex-row">
              {canMutateSelectedOrder &&
              selectedOrder.status !== "Cancelled" &&
              selectedOrder.status !== "Completed" ? (
                <button
                  type="button"
                  onClick={() => void handleDeleteOrder()}
                  disabled={
                    deleting ||
                    paying ||
                    savingSettlement ||
                    updatingStatus ||
                    uploadingPhoto ||
                    savingJob
                  }
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700 hover:bg-red-100 disabled:opacity-40"
                >
                  <Trash2 size={16} />
                  {deleting ? t.deleting : t.delete}
                </button>
              ) : null}
              <button
                type="button"
                onClick={closeOrderDetail}
                disabled={paying || savingSettlement || deleting || savingJob}
                className="flex-1 rounded-xl bg-neutral-900 px-4 py-3 text-sm font-semibold text-white hover:bg-neutral-800 disabled:opacity-40"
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
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"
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
                  {t.shop}
                </label>
                <select
                  value={createShopId}
                  onChange={(e) => {
                    setCreateShopId(e.target.value);
                    setCreateFieldErrors((prev) => clearFieldError(prev, "shop"));
                  }}
                  disabled={creating || loadingOptions}
                  className={fieldErrorClass(
                    "w-full rounded-xl border border-neutral-300 bg-white px-3 py-2.5 text-sm text-neutral-900 outline-none focus:border-orange-400",
                    Boolean(createFieldErrors.shop),
                  )}
                >
                  <option value="">{t.selectShop}</option>
                  {shopOptions.map((shop) => (
                    <option key={shop.id} value={shop.id}>
                      {shop.name}
                    </option>
                  ))}
                </select>
                {createFieldErrors.shop ? (
                  <p className="mt-1 text-sm text-red-600">{createFieldErrors.shop}</p>
                ) : null}
                {!loadingOptions && shopOptions.length === 0 ? (
                  <p className="mt-1 text-xs text-neutral-500">{t.noShops}</p>
                ) : null}
              </div>

              <div>
                <label className="mb-1 block text-sm text-neutral-500">
                  {t.receiverName}
                </label>
                <input
                  value={createReceiverName}
                  onChange={(e) => {
                    setCreateReceiverName(e.target.value);
                    setCreateFieldErrors((prev) =>
                      clearFieldError(prev, "receiver_name"),
                    );
                  }}
                  disabled={creating}
                  placeholder={t.receiverNamePlaceholder}
                  className={fieldErrorClass(
                    "w-full rounded-xl border border-neutral-300 px-3 py-2.5 text-sm text-neutral-900 outline-none focus:border-orange-400",
                    Boolean(createFieldErrors.receiver_name),
                  )}
                />
                {createFieldErrors.receiver_name ? (
                  <p className="mt-1 text-sm text-red-600">
                    {createFieldErrors.receiver_name}
                  </p>
                ) : null}
              </div>

              <div>
                <label className="mb-1 block text-sm text-neutral-500">
                  {t.receiverPhone}
                </label>
                <input
                  value={createReceiverPhone}
                  onChange={(e) => {
                    setCreateReceiverPhone(e.target.value);
                    setCreateFieldErrors((prev) =>
                      clearFieldError(prev, "receiver_phone"),
                    );
                  }}
                  disabled={creating}
                  placeholder={t.receiverPhonePlaceholder}
                  inputMode="tel"
                  className={fieldErrorClass(
                    "w-full rounded-xl border border-neutral-300 px-3 py-2.5 text-sm text-neutral-900 outline-none focus:border-orange-400",
                    Boolean(createFieldErrors.receiver_phone),
                  )}
                />
                {createFieldErrors.receiver_phone ? (
                  <p className="mt-1 text-sm text-red-600">
                    {createFieldErrors.receiver_phone}
                  </p>
                ) : null}
              </div>

              <div>
                <label className="mb-1 block text-sm text-neutral-500">
                  {t.receiverPhone2}
                </label>
                <input
                  value={createReceiverPhone2}
                  onChange={(e) => {
                    setCreateReceiverPhone2(e.target.value);
                    setCreateFieldErrors((prev) =>
                      clearFieldError(prev, "receiver_phone2"),
                    );
                  }}
                  disabled={creating}
                  placeholder={t.receiverPhone2Placeholder}
                  inputMode="tel"
                  className={fieldErrorClass(
                    "w-full rounded-xl border border-neutral-300 px-3 py-2.5 text-sm text-neutral-900 outline-none focus:border-orange-400",
                    Boolean(createFieldErrors.receiver_phone2),
                  )}
                />
                {createFieldErrors.receiver_phone2 ? (
                  <p className="mt-1 text-sm text-red-600">
                    {createFieldErrors.receiver_phone2}
                  </p>
                ) : null}
              </div>

              <div>
                <label className="mb-1 block text-sm text-neutral-500">
                  {t.receiverAddress}
                </label>
                <textarea
                  value={createReceiverAddress}
                  onChange={(e) => {
                    setCreateReceiverAddress(e.target.value);
                    setCreateFieldErrors((prev) =>
                      clearFieldError(prev, "receiver_address"),
                    );
                  }}
                  disabled={creating}
                  placeholder={t.receiverAddressPlaceholder}
                  rows={3}
                  className={fieldErrorClass(
                    "w-full resize-y rounded-xl border border-neutral-300 px-3 py-2.5 text-sm text-neutral-900 outline-none focus:border-orange-400",
                    Boolean(createFieldErrors.receiver_address),
                  )}
                />
                {createFieldErrors.receiver_address ? (
                  <p className="mt-1 text-sm text-red-600">
                    {createFieldErrors.receiver_address}
                  </p>
                ) : null}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-sm text-neutral-500">
                    {t.receiverCity}
                  </label>
                  <SearchableSelect
                    value={createReceiverCity}
                    options={cityOptions(createReceiverCity)}
                    placeholder={t.searchLocation}
                    emptyMessage={t.noLocationMatches}
                    getOptionLabel={(option) =>
                      displayLocationName(option, language)
                    }
                    aria-label={t.receiverCity}
                    disabled={creating}
                    onChange={(nextCity) => {
                      setCreateReceiverCity(nextCity);
                      const nextTownships = townshipsForCity(nextCity);
                      if (!nextTownships.includes(createReceiverTownship)) {
                        setCreateReceiverTownship(defaultTownshipForCity(nextCity));
                      }
                      setCreateFieldErrors((prev) =>
                        clearFieldError(prev, "receiver_city"),
                      );
                    }}
                    className={fieldErrorClass(
                      "w-full rounded-xl border border-neutral-300 px-3 py-2.5 text-sm text-neutral-900 outline-none focus:border-orange-400",
                      Boolean(createFieldErrors.receiver_city),
                    )}
                  />
                  {createFieldErrors.receiver_city ? (
                    <p className="mt-1 text-sm text-red-600">
                      {createFieldErrors.receiver_city}
                    </p>
                  ) : null}
                </div>
                <div>
                  <label className="mb-1 block text-sm text-neutral-500">
                    {t.receiverTownship}
                  </label>
                  <SearchableSelect
                    value={createReceiverTownship}
                    options={townshipsForCity(
                      createReceiverCity,
                      createReceiverTownship,
                    )}
                    placeholder={t.searchLocation}
                    emptyMessage={t.noLocationMatches}
                    getOptionLabel={(option) =>
                      displayLocationName(option, language)
                    }
                    aria-label={t.receiverTownship}
                    disabled={creating}
                    onChange={(nextTownship) => {
                      setCreateReceiverTownship(nextTownship);
                      setCreateFieldErrors((prev) =>
                        clearFieldError(prev, "receiver_township"),
                      );
                    }}
                    className={fieldErrorClass(
                      "w-full rounded-xl border border-neutral-300 px-3 py-2.5 text-sm text-neutral-900 outline-none focus:border-orange-400",
                      Boolean(createFieldErrors.receiver_township),
                    )}
                  />
                  {createFieldErrors.receiver_township ? (
                    <p className="mt-1 text-sm text-red-600">
                      {createFieldErrors.receiver_township}
                    </p>
                  ) : null}
                </div>
              </div>

              {/* Parcel photo UI temporarily hidden
              <div>
                <label className="mb-1 block text-sm text-neutral-500">
                  {t.parcelPhoto}
                </label>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  disabled={creating}
                  aria-label={t.parcelPhoto}
                  onChange={(e) => {
                    const file = e.target.files?.[0] ?? null;
                    if (!file) {
                      onCreateParcelPhotoChange(null);
                      return;
                    }
                    const validationError = validateParcelPhotoFile(file);
                    if (validationError) {
                      setCreateError(validationError);
                      e.target.value = "";
                      onCreateParcelPhotoChange(null);
                      return;
                    }
                    setCreateError("");
                    onCreateParcelPhotoChange(file);
                  }}
                  className="w-full rounded-xl border border-neutral-300 px-3 py-2.5 text-sm text-neutral-900 outline-none file:mr-3 file:rounded-lg file:border-0 file:bg-orange-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-orange-700 focus:border-orange-400"
                />
                <p className="mt-1 text-xs text-neutral-500">
                  {t.parcelPhotoHint}
                </p>
                {createParcelPreview ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={createParcelPreview}
                    alt={t.parcelPhoto}
                    className="mt-3 max-h-40 rounded-xl border border-neutral-200 object-cover"
                  />
                ) : null}
              </div>
              */}

              <div>
                <label className="mb-1 block text-sm text-neutral-500">
                  {t.pickupDate}
                </label>
                <input
                  type="date"
                  value={createPickupDate}
                  onChange={(e) => setCreatePickupDate(e.target.value)}
                  disabled={creating}
                  className="w-full rounded-xl border border-neutral-300 px-3 py-2.5 text-sm text-neutral-900 outline-none focus:border-orange-400"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-sm text-neutral-500">
                    {t.original}
                  </label>
                  <input
                    value={createOriginalAmount}
                    onChange={(e) => setCreateOriginalAmount(e.target.value)}
                    disabled={creating}
                    inputMode="decimal"
                    placeholder="0"
                    className="w-full rounded-xl border border-neutral-300 px-3 py-2.5 text-sm text-neutral-900 outline-none focus:border-orange-400"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm text-neutral-500">
                    {t.deliveryFee}
                  </label>
                  <input
                    value={createDeliveryFee}
                    onChange={(e) => setCreateDeliveryFee(e.target.value)}
                    disabled={creating}
                    inputMode="decimal"
                    placeholder="0"
                    className="w-full rounded-xl border border-neutral-300 px-3 py-2.5 text-sm text-neutral-900 outline-none focus:border-orange-400"
                  />
                </div>
              </div>

              <p className="text-sm text-neutral-600">
                {t.amount}:{" "}
                <span className="font-semibold text-neutral-950">
                  {formatMoney(previewTotal)} MMK
                </span>
              </p>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-sm text-neutral-500">
                    {t.paymentType}
                  </label>
                  <select
                    value={createPaymentType}
                    onChange={(e) =>
                      setCreatePaymentType(
                        e.target.value as ApiOrderPaymentType,
                      )
                    }
                    disabled={creating}
                    className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2.5 text-sm text-neutral-900 outline-none focus:border-orange-400"
                  >
                    <option value="cash_paid">{t.cashPaid}</option>
                    <option value="deli_chgs_only">{t.deliChgsOnly}</option>
                    <option value="package_only">{t.packageOnly}</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-sm text-neutral-500">
                    {t.channel}
                  </label>
                  <select
                    value={createChannel}
                    onChange={(e) => {
                      const next = e.target.value as ApiFulfillmentChannel;
                      setCreateChannel(next);
                      if (next === "delivery" && !createDeliveryDate) {
                        setCreateDeliveryDate(todayInputValue());
                      }
                    }}
                    disabled={creating}
                    className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2.5 text-sm text-neutral-900 outline-none focus:border-orange-400"
                  >
                    <option value="delivery">{t.channelDelivery}</option>
                    <option value="royal">{t.channelRoyal}</option>
                    <option value="freelance">{t.channelFreelance}</option>
                    <option value="gate">{t.channelGate}</option>
                    <option value="not_delivery">{t.channelNotDelivery}</option>
                    <option value="return">{t.channelReturn}</option>
                  </select>
                </div>
              </div>

              {createChannel === "royal" ? (
                <div>
                  <label className="mb-1 block text-sm text-neutral-500">
                    {t.royalChgs}
                  </label>
                  <input
                    value={createRoyalChgs}
                    onChange={(e) => setCreateRoyalChgs(e.target.value)}
                    disabled={creating}
                    inputMode="decimal"
                    placeholder="0"
                    aria-label={t.royalChgs}
                    className="w-full rounded-xl border border-neutral-300 px-3 py-2.5 text-sm text-neutral-900 outline-none focus:border-orange-400"
                  />
                </div>
              ) : null}

              {createChannel === "delivery" ? (
                <div>
                  <label className="mb-1 block text-sm text-neutral-500">
                    {t.deliveryDate}
                  </label>
                  <input
                    type="date"
                    value={createDeliveryDate}
                    onChange={(e) => {
                      setCreateDeliveryDate(e.target.value);
                      setCreateFieldErrors((prev) =>
                        clearFieldError(prev, "delivery_date"),
                      );
                    }}
                    disabled={creating}
                    required
                    className={fieldErrorClass(
                      "w-full rounded-xl border border-neutral-300 px-3 py-2.5 text-sm text-neutral-900 outline-none focus:border-orange-400",
                      Boolean(createFieldErrors.delivery_date),
                    )}
                  />
                  {createFieldErrors.delivery_date ? (
                    <p className="mt-1 text-sm text-red-600">
                      {createFieldErrors.delivery_date}
                    </p>
                  ) : null}
                </div>
              ) : null}

              <div>
                <label className="mb-1 block text-sm text-neutral-500">
                  {t.note}
                </label>
                <textarea
                  value={createNote}
                  onChange={(e) => setCreateNote(e.target.value)}
                  disabled={creating}
                  rows={3}
                  className="w-full resize-none rounded-xl border border-neutral-300 px-3 py-2.5 text-sm text-neutral-900 outline-none focus:border-orange-400"
                />
              </div>

              {createError ? (
                <p className="text-sm text-red-600">{createError}</p>
              ) : null}
              {createFieldErrors.parcel_photo ? (
                <p className="mt-1 text-sm text-red-600">
                  {createFieldErrors.parcel_photo}
                </p>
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
                  disabled={creating || loadingOptions}
                  className="flex-1 rounded-xl bg-orange-500 px-4 py-3 text-sm font-semibold text-white hover:bg-orange-600 disabled:opacity-40"
                >
                  {creating ? t.creating : t.save}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showExport ? (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4"
          onClick={closeExport}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="export-orders-title"
          >
            <div className="mb-5 flex items-start justify-between gap-3">
              <h2
                id="export-orders-title"
                className="text-lg font-bold text-neutral-950"
              >
                {t.exportTitle}
              </h2>
              <button
                type="button"
                onClick={closeExport}
                disabled={exporting}
                className="rounded-lg p-1 text-neutral-500 hover:bg-neutral-100 hover:text-neutral-800 disabled:opacity-40"
                aria-label={t.close}
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <p className="mb-2 text-sm font-medium text-neutral-600">
                  {globalT.common.dateFrom} / {globalT.common.dateTo}
                </p>
                <DateRangeFilter
                  createdFrom={exportFrom}
                  createdTo={exportTo}
                  fromLabel={globalT.common.dateFrom}
                  toLabel={globalT.common.dateTo}
                  onCreatedFromChange={setExportFrom}
                  onCreatedToChange={setExportTo}
                />
              </div>

              <label className="block">
                <span className="mb-1 block text-sm text-neutral-500">
                  {t.status}
                </span>
                <select
                  value={exportStatus}
                  onChange={(e) =>
                    setExportStatus(parseUiStatusFromQuery(e.target.value))
                  }
                  disabled={exporting}
                  className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2.5 text-sm font-medium text-neutral-800 outline-none focus:border-orange-400 disabled:opacity-40"
                >
                  <option value="All">{t.allStatus}</option>
                  <option value="Pending">{t.pendingLabel}</option>
                  <option value="Confirmed">{t.confirmedLabel}</option>
                  <option value="Processing">{t.processing}</option>
                  <option value="Shipping">{t.shipping}</option>
                  <option value="Completed">{t.completed}</option>
                  <option value="Cancelled">{t.cancelled}</option>
                </select>
              </label>

              <label className="block">
                <span className="mb-1 block text-sm text-neutral-500">
                  {t.shop}
                </span>
                <select
                  value={exportShopId}
                  onChange={(e) => setExportShopId(e.target.value)}
                  disabled={exporting || exportLoadingShops}
                  className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2.5 text-sm font-medium text-neutral-800 outline-none focus:border-orange-400 disabled:opacity-40"
                >
                  <option value="">{t.allShops}</option>
                  {shopOptions.map((shop) => (
                    <option key={shop.id} value={shop.id}>
                      {shop.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="mb-1 block text-sm text-neutral-500">
                  {t.paymentType}
                </span>
                <select
                  value={exportPaymentType}
                  onChange={(e) =>
                    setExportPaymentType(
                      e.target.value as "All" | ApiOrderPaymentType,
                    )
                  }
                  disabled={exporting}
                  className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2.5 text-sm font-medium text-neutral-800 outline-none focus:border-orange-400 disabled:opacity-40"
                >
                  <option value="All">{t.allPaymentTypes}</option>
                  <option value="cash_paid">{t.cashPaid}</option>
                  <option value="deli_chgs_only">{t.deliChgsOnly}</option>
                  <option value="package_only">{t.packageOnly}</option>
                </select>
              </label>

              <label className="block">
                <span className="mb-1 block text-sm text-neutral-500">
                  {t.channel}
                </span>
                <select
                  value={exportChannel}
                  onChange={(e) =>
                    setExportChannel(
                      e.target.value as "All" | ApiFulfillmentChannel,
                    )
                  }
                  disabled={exporting}
                  className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2.5 text-sm font-medium text-neutral-800 outline-none focus:border-orange-400 disabled:opacity-40"
                >
                  <option value="All">{t.allChannels}</option>
                  <option value="delivery">{t.channelDelivery}</option>
                  <option value="royal">{t.channelRoyal}</option>
                  <option value="freelance">{t.channelFreelance}</option>
                  <option value="gate">{t.channelGate}</option>
                  <option value="not_delivery">{t.channelNotDelivery}</option>
                  <option value="return">{t.channelReturn}</option>
                </select>
              </label>

              <label className="block">
                <span className="mb-1 block text-sm text-neutral-500">
                  {t.payment}
                </span>
                <select
                  value={exportPaymentStatus}
                  onChange={(e) =>
                    setExportPaymentStatus(
                      e.target.value as "All" | ApiPaymentStatus,
                    )
                  }
                  disabled={exporting}
                  className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2.5 text-sm font-medium text-neutral-800 outline-none focus:border-orange-400 disabled:opacity-40"
                >
                  <option value="All">{t.allPaymentStatuses}</option>
                  <option value="unpaid">{t.unpaid}</option>
                  <option value="partial">{t.partial}</option>
                  <option value="paid">{t.paid}</option>
                </select>
              </label>

              {exportError ? (
                <p className="text-sm text-red-600">{exportError}</p>
              ) : null}

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={closeExport}
                  disabled={exporting}
                  className="flex-1 rounded-xl border border-neutral-300 px-4 py-3 text-sm font-semibold text-neutral-800 hover:bg-neutral-50 disabled:opacity-40"
                >
                  {t.cancel}
                </button>
                <button
                  type="button"
                  onClick={() => void handleExportConfirm()}
                  disabled={exporting || exportLoadingShops}
                  className="flex-1 rounded-xl bg-orange-500 px-4 py-3 text-sm font-semibold text-white hover:bg-orange-600 disabled:opacity-40"
                >
                  {exporting ? t.exporting : t.exportConfirm}
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {cancelConfirmOpen ? (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4"
          onClick={closeCancelConfirm}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="cancel-job-confirm-title"
          >
            <h2
              id="cancel-job-confirm-title"
              className="text-lg font-bold text-neutral-950"
            >
              {t.deleteConfirmTitle}
            </h2>
            <p className="mt-2 text-sm text-neutral-600">{t.deleteConfirm}</p>
            <div className="mt-6 flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                onClick={closeCancelConfirm}
                disabled={deleting || savingJob || updatingStatus}
                className="flex-1 rounded-xl border border-neutral-300 px-4 py-3 text-sm font-semibold text-neutral-800 hover:bg-neutral-50 disabled:opacity-40"
              >
                {t.deleteConfirmNo}
              </button>
              <button
                type="button"
                onClick={() => void confirmCancelJob()}
                disabled={deleting || savingJob || updatingStatus}
                className="flex-1 rounded-xl bg-red-600 px-4 py-3 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-40"
              >
                {deleting ? t.deleting : t.deleteConfirmYes}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
