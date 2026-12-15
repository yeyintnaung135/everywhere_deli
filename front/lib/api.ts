import { clearTokens, getAccessToken } from "@/lib/tokens";

export type ApiEnvelope<T> = {
  success: boolean;
  data: T;
  meta?: {
    count: number;
    page: number;
    page_size: number;
  };
  message?: string;
  errors?: Record<string, unknown>;
};

export class ApiError extends Error {
  status: number;
  errors: Record<string, unknown>;
  body: ApiEnvelope<unknown> | null;

  constructor(
    message: string,
    status: number,
    errors: Record<string, unknown> = {},
    body: ApiEnvelope<unknown> | null = null,
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.errors = errors;
    this.body = body;
  }
}

type ApiOptions = RequestInit & {
  auth?: boolean;
  skipRefresh?: boolean;
  json?: unknown;
};

type SessionExpiredHandler = () => void;

let sessionExpiredHandler: SessionExpiredHandler | null = null;

export function setSessionExpiredHandler(
  handler: SessionExpiredHandler | null,
): void {
  sessionExpiredHandler = handler;
}

function apiBaseUrl(): string {
  const base = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "");

  if (!base) {
    throw new ApiError("NEXT_PUBLIC_API_URL is not configured.", 0);
  }

  return base;
}

function buildUrl(path: string): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${apiBaseUrl()}${normalized}`;
}

async function parseEnvelope(
  response: Response,
): Promise<ApiEnvelope<unknown> | null> {
  const text = await response.text();

  if (!text) {
    return null;
  }

  try {
    return JSON.parse(text) as ApiEnvelope<unknown>;
  } catch {
    return null;
  }
}

async function refreshAccessToken(): Promise<boolean> {
  // Dynamic import avoids a static cycle: auth.ts imports api from this module.
  const { refresh } = await import("@/lib/auth");
  const tokens = await refresh();
  return tokens !== null;
}

function notifySessionExpired(): void {
  clearTokens();
  sessionExpiredHandler?.();
}

export type ApiResult<T> = {
  data: T;
  meta?: ApiEnvelope<T>["meta"];
  message?: string;
};

export async function api<T>(
  path: string,
  options: ApiOptions = {},
): Promise<ApiResult<T>> {
  const {
    auth = true,
    skipRefresh = false,
    json,
    headers: initHeaders,
    body: initBody,
    ...rest
  } = options;

  const headers = new Headers(initHeaders);

  if (!headers.has("Accept")) {
    headers.set("Accept", "application/json");
  }

  let body = initBody;

  if (json !== undefined) {
    headers.set("Content-Type", "application/json");
    body = JSON.stringify(json);
  } else if (body instanceof FormData) {
    headers.delete("Content-Type");
  }

  if (auth) {
    const access = getAccessToken();

    if (access) {
      headers.set("Authorization", `Bearer ${access}`);
    }
  }

  const response = await fetch(buildUrl(path), {
    ...rest,
    headers,
    body,
  });

  if (response.status === 401 && auth && !skipRefresh) {
    const refreshed = await refreshAccessToken();

    if (refreshed) {
      return api<T>(path, { ...options, skipRefresh: true });
    }

    notifySessionExpired();
  }

  const envelope = await parseEnvelope(response);

  if (!response.ok || envelope?.success === false) {
    const message =
      envelope?.message ||
      (response.status === 401
        ? "Authentication required."
        : `Request failed (${response.status}).`);

    throw new ApiError(
      message,
      response.status,
      (envelope?.errors as Record<string, unknown>) || {},
      envelope,
    );
  }

  if (!envelope) {
    throw new ApiError("Empty response from API.", response.status);
  }

  return {
    data: envelope.data as T,
    meta: envelope.meta,
    message: envelope.message,
  };
}

export type ApiBlobResult = {
  blob: Blob;
  filename: string | null;
};

export function parseContentDispositionFilename(
  header: string | null | undefined,
): string | null {
  if (!header) {
    return null;
  }

  const utf8Match = /filename\*\s*=\s*UTF-8''([^;]+)/i.exec(header);
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1].trim().replace(/^"|"$/g, ""));
    } catch {
      return utf8Match[1].trim().replace(/^"|"$/g, "");
    }
  }

  const plainMatch = /filename\s*=\s*("?)([^";]+)\1/i.exec(header);
  if (plainMatch?.[2]) {
    return plainMatch[2].trim();
  }

  return null;
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = "noopener";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export async function apiBlob(
  path: string,
  options: ApiOptions = {},
): Promise<ApiBlobResult> {
  const {
    auth = true,
    skipRefresh = false,
    json,
    headers: initHeaders,
    body: initBody,
    ...rest
  } = options;

  const headers = new Headers(initHeaders);

  if (!headers.has("Accept")) {
    headers.set("Accept", "*/*");
  }

  let body = initBody;

  if (json !== undefined) {
    headers.set("Content-Type", "application/json");
    body = JSON.stringify(json);
  } else if (body instanceof FormData) {
    headers.delete("Content-Type");
  }

  if (auth) {
    const access = getAccessToken();

    if (access) {
      headers.set("Authorization", `Bearer ${access}`);
    }
  }

  const response = await fetch(buildUrl(path), {
    ...rest,
    headers,
    body,
  });

  if (response.status === 401 && auth && !skipRefresh) {
    const refreshed = await refreshAccessToken();

    if (refreshed) {
      return apiBlob(path, { ...options, skipRefresh: true });
    }

    notifySessionExpired();
  }

  if (!response.ok) {
    const envelope = await parseEnvelope(response);
    const message =
      envelope?.message ||
      (response.status === 401
        ? "Authentication required."
        : `Request failed (${response.status}).`);

    throw new ApiError(
      message,
      response.status,
      (envelope?.errors as Record<string, unknown>) || {},
      envelope,
    );
  }

  const blob = await response.blob();
  const filename = parseContentDispositionFilename(
    response.headers.get("Content-Disposition"),
  );

  return { blob, filename };
}
