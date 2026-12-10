import {
  clearTokens,
  getAccessToken,
  getRefreshToken,
  setTokenPair,
} from "@/lib/tokens";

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
let refreshInFlight: Promise<boolean> | null = null;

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
  if (refreshInFlight) {
    return refreshInFlight;
  }

  refreshInFlight = (async () => {
    const refresh = getRefreshToken();

    if (!refresh) {
      return false;
    }

    try {
      const response = await fetch(buildUrl("/auth/refresh/"), {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ refresh }),
      });

      const envelope = await parseEnvelope(response);

      if (!response.ok || !envelope?.success) {
        clearTokens();
        return false;
      }

      const data = envelope.data as { access?: string; refresh?: string };

      if (!data.access) {
        clearTokens();
        return false;
      }

      setTokenPair(data.access, data.refresh ?? refresh);
      return true;
    } catch {
      clearTokens();
      return false;
    }
  })().finally(() => {
    refreshInFlight = null;
  });

  return refreshInFlight;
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
