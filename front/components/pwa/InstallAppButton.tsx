"use client";

import { useEffect, useState } from "react";
import { Download } from "lucide-react";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

function isStandaloneDisplay(): boolean {
  if (typeof window === "undefined") {
    return false;
  }

  const media =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(display-mode: standalone)").matches;
  const iosStandalone =
    "standalone" in window.navigator &&
    Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone);

  return Boolean(media) || iosStandalone;
}

function isIos(): boolean {
  if (typeof window === "undefined") {
    return false;
  }

  return /iphone|ipad|ipod/i.test(window.navigator.userAgent);
}

type InstallAppButtonProps = {
  className?: string;
  variant?: "primary" | "outline";
};

export default function InstallAppButton({
  className = "",
  variant = "outline",
}: InstallAppButtonProps) {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(
    null,
  );
  const [standalone, setStandalone] = useState(false);
  const [ios, setIos] = useState(false);
  const [dismissedHint, setDismissedHint] = useState(false);

  useEffect(() => {
    setStandalone(isStandaloneDisplay());
    setIos(isIos());

    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      setDeferred(event as BeforeInstallPromptEvent);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
    };
  }, []);

  if (standalone) {
    return null;
  }

  async function handleInstall() {
    if (!deferred) {
      return;
    }

    await deferred.prompt();
    await deferred.userChoice;
    setDeferred(null);
  }

  const baseClass =
    variant === "primary"
      ? "flex w-full items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-orange-600"
      : "flex w-full items-center justify-center gap-2 rounded-xl border border-neutral-300 px-3 py-2.5 text-sm font-semibold text-neutral-800 transition hover:bg-neutral-50";

  if (deferred) {
    return (
      <button
        type="button"
        onClick={() => void handleInstall()}
        className={`${baseClass} ${className}`}
      >
        <Download size={16} />
        Install app
      </button>
    );
  }

  if (ios && !dismissedHint) {
    return (
      <div className={`rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-xs text-neutral-600 ${className}`}>
        <p>
          Add to Home Screen: tap Share, then &quot;Add to Home Screen&quot;.
        </p>
        <button
          type="button"
          onClick={() => setDismissedHint(true)}
          className="mt-2 font-semibold text-neutral-800"
        >
          Dismiss
        </button>
      </div>
    );
  }

  return null;
}
