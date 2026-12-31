"use client";

import { useState, type FormEvent } from "react";
import Image from "next/image";

import {
  getAuthErrorMessage,
  useAuth,
} from "@/components/auth/AuthProvider";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import InstallAppButton from "@/components/pwa/InstallAppButton";
import {
  clearFieldError,
  fieldErrorClass,
  parseFieldErrors,
} from "@/lib/formErrors";
import { uiCopy } from "@/lib/bilingual";

const loginCopy = {
  en: {
    subtitle: "Sign in to manage orders and deliveries",
    username: "Username",
    password: "Password",
    usernameRequired: "Username is required.",
    passwordRequired: "Password is required.",
    signingIn: "Signing in…",
    signIn: "Sign in",
  },
  my: {
    subtitle: "အော်ဒါနှင့် ပို့ဆောင်မှုများ စီမံရန် အကောင့်ဝင်ပါ",
    username: "အသုံးပြုသူအမည်",
    password: "စကားဝှက်",
    usernameRequired: "အသုံးပြုသူအမည် လိုအပ်သည်။",
    passwordRequired: "စကားဝှက် လိုအပ်သည်။",
    signingIn: "ဝင်နေသည်…",
    signIn: "အကောင့်ဝင်ရန်",
  },
};

export default function LoginPage() {
  const { login } = useAuth();
  const { language } = useLanguage();
  const t = uiCopy(language, loginCopy);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const nextErrors: Record<string, string> = {};
    if (!username.trim()) {
      nextErrors.username = t.usernameRequired;
    }
    if (!password) {
      nextErrors.password = t.passwordRequired;
    }
    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      setError("");
      return;
    }

    setError("");
    setFieldErrors({});
    setSubmitting(true);

    try {
      await login(username.trim(), password);
    } catch (err) {
      const parsed = parseFieldErrors(err, language);
      setFieldErrors(parsed.fields);
      setError(parsed.form || getAuthErrorMessage(err, language));
      setSubmitting(false);
    }
  }

  return (
    <div className="login-shell flex min-h-screen items-center justify-center px-4">
      <div className="login-orb login-orb-a" aria-hidden />
      <div className="login-orb login-orb-b" aria-hidden />

      <div className="login-card relative z-10 w-full max-w-md rounded-2xl border border-neutral-200/80 bg-white/95 p-8 shadow-sm backdrop-blur-sm">
        <div className="login-brand mb-8 flex flex-col items-center text-center">
          <Image
            src="/icons/icon-192.png"
            alt="Hopohdepoh Delivery"
            width={48}
            height={48}
            className="mb-4 h-12 w-12 rounded-xl object-cover"
            priority
          />
          <h1 className="text-xl font-bold text-neutral-950">
            Hopohdepoh Delivery
          </h1>
          <p className="mt-1 text-sm text-neutral-500">{t.subtitle}</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="login-form-item">
            <label
              htmlFor="username"
              className="mb-1.5 block text-sm font-medium text-neutral-700"
            >
              {t.username}
            </label>
            <input
              id="username"
              name="username"
              type="text"
              autoComplete="username"
              value={username}
              onChange={(event) => {
                setUsername(event.target.value);
                setFieldErrors((prev) => clearFieldError(prev, "username"));
              }}
              className={fieldErrorClass(
                "w-full rounded-xl border border-neutral-200 bg-white px-3.5 py-2.5 text-sm text-neutral-900 outline-none transition focus:border-orange-400 focus:ring-2 focus:ring-orange-100",
                Boolean(fieldErrors.username),
              )}
            />
            {fieldErrors.username ? (
              <p className="mt-1 text-sm text-red-600">{fieldErrors.username}</p>
            ) : null}
          </div>

          <div className="login-form-item">
            <label
              htmlFor="password"
              className="mb-1.5 block text-sm font-medium text-neutral-700"
            >
              {t.password}
            </label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                setFieldErrors((prev) => clearFieldError(prev, "password"));
              }}
              className={fieldErrorClass(
                "w-full rounded-xl border border-neutral-200 bg-white px-3.5 py-2.5 text-sm text-neutral-900 outline-none transition focus:border-orange-400 focus:ring-2 focus:ring-orange-100",
                Boolean(fieldErrors.password),
              )}
            />
            {fieldErrors.password ? (
              <p className="mt-1 text-sm text-red-600">{fieldErrors.password}</p>
            ) : null}
          </div>

          {error ? (
            <p className="login-form-item text-sm text-red-600" role="alert">
              {error}
            </p>
          ) : null}

          <div className="login-form-item">
            <button
              type="submit"
              disabled={submitting}
              className={`flex w-full items-center justify-center rounded-xl bg-orange-500 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-60 ${
                submitting ? "login-submit-busy" : ""
              }`}
            >
              {submitting ? t.signingIn : t.signIn}
            </button>
          </div>
        </form>

        <div className="login-form-item mt-4">
          <InstallAppButton />
        </div>
      </div>
    </div>
  );
}
