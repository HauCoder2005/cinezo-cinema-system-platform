import axios, {
  AxiosError,
  type AxiosInstance,
  type CreateAxiosDefaults,
} from "axios";
import { appConfig } from "@/config";
import { httpErrorMessage } from "@/lib/user-messages";
import type {
  IHttpError,
  IResponse,
  IServerError,
  RetryableAxiosRequestConfig,
} from "@/types/core/api-types";

const csrfRequests = new Map<string, Promise<string>>();
const clientPool = new Map<string, AxiosInstance>();

// Shared refresh promise across concurrent 401 responses to prevent refresh storms
let refreshPromise: Promise<unknown> | null = null;

// Incremented whenever the session identity changes (login/logout). A refresh or
// session check started under an older epoch must not tear down a newer session.
let authEpoch = 0;

export function getAuthEpoch(): number {
  return authEpoch;
}

export function bumpAuthEpoch(): number {
  authEpoch += 1;
  return authEpoch;
}

/** True only when the backend definitively rejected the session (not network/5xx). */
export function isSessionRejected(error: unknown): boolean {
  const status = (error as { status?: number } | null)?.status;
  return status === 401;
}

function postRefresh(baseUrl: string, csrfToken: string) {
  return axios.post(
    `${baseUrl}/auth/refresh`,
    {},
    { withCredentials: true, headers: { "X-XSRF-TOKEN": csrfToken } },
  );
}

async function refreshSession(baseUrl: string): Promise<unknown> {
  try {
    return await postRefresh(baseUrl, await fetchCsrfToken(baseUrl));
  } catch (error) {
    // A stale cached CSRF token yields 403: refetch it once and retry.
    if ((error as AxiosError).response?.status !== 403) throw error;
    clearCsrfTokenCache(baseUrl);
    return postRefresh(baseUrl, await fetchCsrfToken(baseUrl));
  }
}

const PUBLIC_AUTH_ENDPOINTS = [
  "/auth/login",
  "/auth/logout",
  "/auth/refresh",
  "/auth/csrf",
  "/auth/oauth2/",
  "/auth/register/",
  "/auth/forgot/",
];

function normalizeBaseUrl(baseUrl?: string): string {
  return (baseUrl || appConfig.apiEndpoint).replace(/\/+$/, "");
}

function isPublicAuthEndpoint(url?: string): boolean {
  if (!url) return false;
  return PUBLIC_AUTH_ENDPOINTS.some((endpoint) => url.includes(endpoint));
}

export function clearCsrfTokenCache(baseUrl?: string): void {
  if (baseUrl) {
    csrfRequests.delete(normalizeBaseUrl(baseUrl));
    return;
  }
  csrfRequests.clear();
}

export function fetchCsrfToken(baseUrl?: string): Promise<string> {
  const endpoint = normalizeBaseUrl(baseUrl);
  const pending = csrfRequests.get(endpoint);
  if (pending) return pending;

  const request = axios
    .get<IResponse<{ token: string }>>(`${endpoint}/auth/csrf`, {
      withCredentials: true,
    })
    .then((response) => response.data.data.token)
    .catch((error) => {
      csrfRequests.delete(endpoint);
      throw error;
    });

  csrfRequests.set(endpoint, request);
  return request;
}

export function normalizeHttpError(
  err: AxiosError<Partial<IServerError>>,
): IHttpError {
  const data = err.response?.data;
  const status =
    err.response?.status ?? data?.statusCode ?? data?.status ?? err.status;
  const rawCode = data?.code ?? err.code;
  const code = rawCode != null ? String(rawCode) : undefined;
  const fallbackErrorText =
    typeof data?.error === "string" && data.error.trim().length > 0
      ? data.error
      : undefined;

  return {
    status,
    statusCode: data?.statusCode ?? status,
    code,
    message: httpErrorMessage(status, data?.message || fallbackErrorText || err.message),
    validationErrors: data?.validationErrors,
    errors: data?.errors ?? data?.validationErrors,
    error: true,
  };
}

function createConfiguredClient(baseUrl: string): AxiosInstance {
  const config: CreateAxiosDefaults = {
    baseURL: baseUrl,
    timeout: 15000,
    withCredentials: true,
    xsrfCookieName: "XSRF-TOKEN",
    xsrfHeaderName: "X-XSRF-TOKEN",
    paramsSerializer: {
      indexes: null,
    },
  };

  const instance = axios.create(config);

  instance.interceptors.request.use(async (reqConfig) => {
    const method = reqConfig.method?.toLowerCase();
    if (method && !["get", "head", "options"].includes(method)) {
      reqConfig.headers.set("X-XSRF-TOKEN", await fetchCsrfToken(baseUrl));
    }

    if (typeof window !== "undefined") {
      const lang =
        localStorage.getItem("i18nextLng") ||
        localStorage.getItem("lang") ||
        "vi";
      reqConfig.headers["X-Lang"] = lang;
    }

    return reqConfig;
  });

  instance.interceptors.response.use(
    (response) => response,
    async (error: AxiosError<Partial<IServerError>>) => {
      const originalRequest = error.config as
        | RetryableAxiosRequestConfig
        | undefined;

      if (!originalRequest) {
        return Promise.reject(normalizeHttpError(error));
      }

      const status = error.response?.status;

      // Backend GlobalExceptionHandler returns code === "FORBIDDEN" for real
      // authorization denials. A 403 without that code can be a stale CSRF token.
      if (status === 403) {
        clearCsrfTokenCache(baseUrl);
        const isAuthorizationDenied = error.response?.data?.code === "FORBIDDEN";
        const method = originalRequest.method?.toLowerCase();
        const isMutatingRequest =
          Boolean(method) && !["get", "head", "options"].includes(method!);

        if (
          !isAuthorizationDenied &&
          isMutatingRequest &&
          !originalRequest._csrfRetry
        ) {
          originalRequest._csrfRetry = true;
          try {
            return await instance(originalRequest);
          } catch (retryError) {
            return Promise.reject(
              normalizeHttpError(retryError as AxiosError<Partial<IServerError>>),
            );
          }
        }
      }

      if (
        status === 401 &&
        !originalRequest._retry &&
        !isPublicAuthEndpoint(originalRequest.url)
      ) {
        originalRequest._retry = true;

        const epochAtStart = authEpoch;
        if (!refreshPromise) {
          refreshPromise = refreshSession(baseUrl).finally(() => {
            refreshPromise = null;
          });
        }

        try {
          await refreshPromise;
        } catch (refreshError) {
          const normalized = normalizeHttpError(
            refreshError as AxiosError<Partial<IServerError>>,
          );
          // Log out only when the backend rejected the refresh token, and only if
          // no login/logout happened while this refresh was in flight.
          if (
            typeof window !== "undefined" &&
            isSessionRejected(normalized) &&
            epochAtStart === authEpoch
          ) {
            window.dispatchEvent(new Event("authRefreshFailed"));
          }
          return Promise.reject(normalized);
        }
        return instance(originalRequest);
      }

      return Promise.reject(normalizeHttpError(error));
    },
  );

  return instance;
}

/**
 * Returns a shared Axios instance per normalized base URL so models reuse
 * a single HTTP client and interceptor chain instead of allocating dozens of instances.
 */
export function getSharedHttpClient(baseUrl?: string): AxiosInstance {
  const normalized = normalizeBaseUrl(baseUrl);
  const existing = clientPool.get(normalized);
  if (existing) return existing;

  const created = createConfiguredClient(normalized);
  clientPool.set(normalized, created);
  return created;
}
