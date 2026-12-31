import { ApiError } from "@/lib/api";
import { bilingualText } from "@/lib/bilingual";

export type UiLanguage = "en" | "my";

export type ParsedFieldErrors = {
  fields: Record<string, string>;
  form?: string;
};

const EXACT_MY: Record<string, string> = {
  "This field may not be blank.": "ဤအကွက်ကို အလွတ်မထားရပါ။",
  "This field is required.": "ဤအကွက် လိုအပ်သည်။",
  "HTML markup is not allowed.": "HTML အမှတ်အသားများ မသုံးရပါ။",
  "Control characters are not allowed.": "ထိန်းချုပ်အက္ခရာများ မသုံးရပါ။",
  "Enter a valid phone number using digits and + - ( ) spaces only.":
    "ဖုန်းနံပါတ်တွင် ကိန်းဂဏန်းနှင့် + - ( ) နေရာလွတ်သာ သုံးပါ။",
  "Use only letters, numbers, and - _ . / characters.":
    "စာလုံး၊ ကိန်းဂဏန်းနှင့် - _ . / သာ သုံးပါ။",
  "Delivery date is required when channel is Delivery.":
    "Channel က Delivery ဖြစ်ရင် ပို့ဆောင်ရက် လိုအပ်သည်။",
  "Select a valid city.": "မှန်ကန်သော မြို့ကို ရွေးပါ။",
  "Select a valid township for the selected city.":
    "ရွေးထားသော မြို့အတွက် မှန်ကန်သော မြို့နယ်ကို ရွေးပါ။",
  "Shop not found.": "ဆိုင် မတွေ့ပါ။",
  "Inactive shops cannot be used for orders.":
    "ပိတ်ထားသောဆိုင်ကို အော်ဒါအတွက် မသုံးနိုင်ပါ။",
  "Orders linked to inactive shops cannot be updated.":
    "ပိတ်ထားသောဆိုင်နှင့် ချိတ်ထားသော အော်ဒါကို ပြင်၍မရပါ။",
  "Customer not found.": "ဖောက်သည် မတွေ့ပါ။",
  "Inactive customers cannot be used for orders.":
    "ပိတ်ထားသောဖောက်သည်ကို အော်ဒါအတွက် မသုံးနိုင်ပါ။",
  "Provide a customer id, or receiver_name and receiver_phone.":
    "ဖောက်သည် id သို့မဟုတ် လက်ခံသူအမည်နှင့် ဖုန်း ပေးပါ။",
  "Inactive receivers cannot be used for orders.":
    "ပိတ်ထားသော လက်ခံသူကို အော်ဒါအတွက် မသုံးနိုင်ပါ။",
  "receiver_name and receiver_phone are required when updating receiver.":
    "လက်ခံသူပြင်ရာတွင် အမည်နှင့် ဖုန်း လိုအပ်သည်။",
  "At least one order item is required.": "အော်ဒါပစ္စည်း အနည်းဆုံး တစ်ခု လိုအပ်သည်။",
  "Omit items for courier jobs, or provide at least one item.":
    "Courier အလုပ်အတွက် items မထည့်ပါ၊ သို့မဟုတ် အနည်းဆုံး တစ်ခု ပေးပါ။",
  "Product not found.": "ကုန်ပစ္စည်း မတွေ့ပါ။",
  "Quantity must be greater than zero.": "အရေအတွက်သည် သုညထက် ကြီးရမည်။",
  "Discount cannot be negative.": "လျှော့ဈေး အနုတ်မဖြစ်ရပါ။",
  "Discount cannot exceed the order subtotal.":
    "လျှော့ဈေးသည် အော်ဒါစုစုပေါင်းထက် မကျော်ရပါ။",
  "Delivery fee cannot be negative.": "ပို့ဆောင်ခ အနုတ်မဖြစ်ရပါ။",
  "Order total cannot be negative.": "အော်ဒါစုစုပေါင်း အနုတ်မဖြစ်ရပါ။",
  "Parcel photo is required.": "ပါဆယ်ပုံ လိုအပ်သည်။",
  "Only photo files are allowed (JPEG, PNG, or WebP).":
    "ဓာတ်ပုံဖိုင်သာ တင်နိုင်သည် (JPEG, PNG, WebP)။",
  "Parcel photo must be 5MB or smaller.": "ပါဆယ်ပုံသည် 5MB ထက် မကျော်ရ။",
  "A product with this SKU already exists.": "ဤ SKU ဖြင့် ကုန်ပစ္စည်း ရှိပြီးသားဖြစ်သည်။",
  "Price must be greater than zero.": "ဈေးနှုန်းသည် သုညထက် ကြီးရမည်။",
  "Amount must be greater than zero.": "ပမာဏသည် သုညထက် ကြီးရမည်။",
  "Completed orders cannot be cancelled.": "ပြီးဆုံးပြီးသော အော်ဒါကို ပယ်ဖျက်၍မရပါ။",
  "Could not allocate a unique order number.":
    "အော်ဒါနံပါတ် ထူးခြားစွာ မထုတ်နိုင်ပါ။",
  "Order total cannot be lower than completed payments already recorded.":
    "ပေးပြီးငွေထက် အော်ဒါစုစုပေါင်း ပိုနည်း၍မရပါ။",
  "Payments cannot be recorded for a cancelled order.":
    "ပယ်ဖျက်ထားသော အော်ဒါအတွက် ငွေမကောက်ခံနိုင်ပါ။",
  "Payment amount exceeds the remaining balance.":
    "ငွေပမာဏသည် ကျန်ငွေထက် ကျော်နေသည်။",
  "Invalid username or password.": "အသုံးပြုသူအမည် သို့မဟုတ် စကားဝှက် မမှန်ကန်ပါ။",
  "This account is inactive.": "ဤအကောင့်ကို ပိတ်ထားသည်။",
  "Unable to sign in.": "အကောင့်ဝင်၍မရပါ။",
  "Validation failed.": "အချက်အလက် မမှန်ကန်ပါ။",
  "Request failed.": "တောင်းဆိုမှု မအောင်မြင်ပါ။",
  "Authentication required.": "အကောင့်ဝင်ရန် လိုအပ်သည်။",
  "You do not have permission to perform this action.":
    "ဤလုပ်ဆောင်ချက်အတွက် ခွင့်ပြုချက် မရှိပါ။",
  "The requested resource was not found.": "တောင်းဆိုသော အချက်အလက် မတွေ့ပါ။",
  "The request conflicts with the current state of the resource.":
    "လက်ရှိအခြေအနေနှင့် မကိုက်ညီပါ။",
  "A user with that username already exists.":
    "ဤအသုံးပြုသူအမည် ရှိပြီးသားဖြစ်သည်။",
  "You cannot create a user with that role.":
    "ဤအခန်းကဏ္ဍဖြင့် အသုံးပြုသူ မဖန်တီးနိုင်ပါ။",
};

const MAX_LENGTH_RE =
  /^Ensure this field has no more than (\d+) characters\.$/;
const ITEM_QTY_RE = /^Item (\d+) quantity must be greater than zero\.$/;
const PRODUCT_INACTIVE_RE = /^Product (.+) is inactive\.$/;
const PRODUCT_DUP_RE = /^Product (.+) is listed more than once\.$/;
const INVALID_STATUS_RE = /^Invalid status: (.+)\.$/;
const ROLE_NOT_CONFIGURED_RE = /^Role '(.+)' is not configured\.$/;
const NOT_VALID_CHOICE_RE = /^"(.+)" is not a valid choice\.$/;

const FALLBACK_MY = "အချက်အလက် မမှန်ကန်ပါ။";

export function translateValidationMessage(
  message: string,
  language: UiLanguage,
): string {
  const trimmed = message.trim();
  if (!trimmed) {
    return language === "my"
      ? bilingualText(FALLBACK_MY, "Request failed.")
      : "Request failed.";
  }

  if (language === "en") {
    return trimmed;
  }

  const exact = EXACT_MY[trimmed];
  if (exact) {
    return bilingualText(exact, trimmed);
  }

  let match = trimmed.match(MAX_LENGTH_RE);
  if (match) {
    return bilingualText(
      `ဤအကွက်သည် စာလုံး ${match[1]} လုံးထက် မကျော်ရပါ။`,
      trimmed,
    );
  }

  match = trimmed.match(ITEM_QTY_RE);
  if (match) {
    return bilingualText(
      `ပစ္စည်း ${match[1]} ၏ အရေအတွက်သည် သုညထက် ကြီးရမည်။`,
      trimmed,
    );
  }

  match = trimmed.match(PRODUCT_INACTIVE_RE);
  if (match) {
    return bilingualText(`ကုန်ပစ္စည်း ${match[1]} ကို ပိတ်ထားသည်။`, trimmed);
  }

  match = trimmed.match(PRODUCT_DUP_RE);
  if (match) {
    return bilingualText(`ကုန်ပစ္စည်း ${match[1]} ကို ထပ်မံ ထည့်ထားသည်။`, trimmed);
  }

  match = trimmed.match(INVALID_STATUS_RE);
  if (match) {
    return bilingualText(`အခြေအနေ မမှန်ကန်ပါ: ${match[1]}`, trimmed);
  }

  match = trimmed.match(ROLE_NOT_CONFIGURED_RE);
  if (match) {
    return bilingualText(
      `အခန်းကဏ္ဍ '${match[1]}' ကို စနစ်တွင် မသတ်မှတ်ရသေးပါ။`,
      trimmed,
    );
  }

  match = trimmed.match(NOT_VALID_CHOICE_RE);
  if (match) {
    return bilingualText(`"${match[1]}" သည် ရွေးချယ်စရာ မဟုတ်ပါ။`, trimmed);
  }

  return bilingualText(FALLBACK_MY, trimmed);
}

function firstMessage(value: unknown): string | null {
  if (typeof value === "string" && value.trim()) {
    return value.trim();
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      if (typeof item === "string" && item.trim()) {
        return item.trim();
      }
      if (item && typeof item === "object") {
        const nested = firstMessage(Object.values(item as object)[0]);
        if (nested) {
          return nested;
        }
      }
    }
  }
  if (value && typeof value === "object") {
    for (const nested of Object.values(value as Record<string, unknown>)) {
      const found = firstMessage(nested);
      if (found) {
        return found;
      }
    }
  }
  return null;
}

const FORM_LEVEL_KEYS = new Set(["non_field_errors", "detail", "items"]);

export function parseFieldErrors(
  error: unknown,
  language: UiLanguage,
): ParsedFieldErrors {
  const fields: Record<string, string> = {};
  let form: string | undefined;

  if (!(error instanceof ApiError)) {
    const message =
      error instanceof Error ? error.message : "Request failed.";
    return {
      fields,
      form: translateValidationMessage(message, language),
    };
  }

  const raw = error.errors || {};
  for (const [key, value] of Object.entries(raw)) {
    const message = firstMessage(value);
    if (!message) {
      continue;
    }
    const translated = translateValidationMessage(message, language);
    if (FORM_LEVEL_KEYS.has(key)) {
      form = form || translated;
    } else {
      fields[key] = translated;
    }
  }

  if (!form && Object.keys(fields).length === 0 && error.message) {
    form = translateValidationMessage(error.message, language);
  }

  return { fields, form };
}

export function clearFieldError(
  errors: Record<string, string>,
  key: string,
): Record<string, string> {
  if (!(key in errors)) {
    return errors;
  }
  const next = { ...errors };
  delete next[key];
  return next;
}

export function fieldErrorClass(
  base: string,
  hasError: boolean,
): string {
  if (!hasError) {
    return base;
  }
  return base
    .replace("border-neutral-300", "border-red-400")
    .replace("border-neutral-200", "border-red-400");
}
