import axios from "axios";
import { getAccessToken, getRefreshToken, setTokens, clearTokens } from "./tokenStore";

const BASE_URL = import.meta.env.VITE_API_BASE_URL || "/api";

const client = axios.create({
  baseURL: BASE_URL,
  withCredentials: true,
});

const GET_CACHE_TTL = 60 * 1000;
const getCache = new Map();
const getInFlight = new Map();

function cacheKey(url, config = {}) {
  return JSON.stringify([url, config.params || {}, getAccessToken() || "anonymous"]);
}

export function getCached(url, config = {}, ttl = GET_CACHE_TTL) {
  const key = cacheKey(url, config);
  const cached = getCache.get(key);
  if (cached && Date.now() - cached.timestamp < ttl) {
    return Promise.resolve(cached.data);
  }
  if (getInFlight.has(key)) return getInFlight.get(key);

  const request = client.get(url, config)
    .then((response) => {
      getCache.set(key, { timestamp: Date.now(), data: response.data });
      return response.data;
    })
    .finally(() => getInFlight.delete(key));
  getInFlight.set(key, request);
  return request;
}

export function clearGetCache() {
  getCache.clear();
}

/** Lets AuthContext wipe the React-side session when silent refresh fails. */
function notifySessionExpired() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("ordp:session-expired"));
  }
}

let inFlightRefresh = null;

/**
 * Deduped token refresh function.
 * Ensures only ONE refresh call is ever in flight across the entire application,
 * preventing token rotation race conditions and invalid "token blacklisted" errors.
 */
export async function refreshTokens() {
  if (inFlightRefresh) {
    return inFlightRefresh;
  }
  const token = getRefreshToken();
  if (!token) {
    throw new Error("No refresh token available");
  }

  inFlightRefresh = (async () => {
    try {
      const { data } = await axios.post(`${BASE_URL}/accounts/refresh/`, {
        refresh: token,
      });
      const newAccess = data.access;
      const newRefresh = data.refresh ?? token;
      setTokens(newAccess, newRefresh);
      client.defaults.headers.common.Authorization = `Bearer ${newAccess}`;
      return { access: newAccess, refresh: newRefresh };
    } finally {
      inFlightRefresh = null;
    }
  })();

  return inFlightRefresh;
}

// ── Request interceptor ──────────────────────────────────────────────────────
// Attach the current in-memory access token to every outgoing request.
client.interceptors.request.use(async (config) => {
  if (config.url?.includes("/accounts/refresh/") || config.url?.includes("/accounts/login/")) {
    return config;
  }

  if (!getAccessToken() && getRefreshToken()) {
    try {
      await refreshTokens();
    } catch {
      // Refresh failed or in progress; downstream interceptor/guard will handle
    }
  }

  const token = getAccessToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// ── Response interceptor — silent token refresh on 401 ──────────────────────
let isRefreshing = false;
let failedQueue = []; // [{ resolve, reject }]

function processQueue(error, newToken = null) {
  failedQueue.forEach(({ resolve, reject }) =>
    error ? reject(error) : resolve(newToken)
  );
  failedQueue = [];
}

client.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    if (!original) return Promise.reject(error);
    original.headers = original.headers || {};

    if (
      error.response?.status !== 401 ||
      original._retry ||
      original.url?.includes("/accounts/refresh/") ||
      original.url?.includes("/accounts/login/")
    ) {
      return Promise.reject(error);
    }

    const refreshToken = getRefreshToken();
    if (!refreshToken) {
      clearTokens();
      notifySessionExpired();
      return Promise.reject(error);
    }

    if (isRefreshing) {
      return new Promise((resolve, reject) => {
        failedQueue.push({ resolve, reject });
      }).then((token) => {
        original.headers.Authorization = `Bearer ${token}`;
        return client(original);
      });
    }

    original._retry = true;
    isRefreshing = true;

    try {
      const { access } = await refreshTokens();
      processQueue(null, access);
      original.headers.Authorization = `Bearer ${access}`;
      return client(original);
    } catch (refreshError) {
      processQueue(refreshError, null);
      clearTokens();
      delete client.defaults.headers.common.Authorization;
      notifySessionExpired();
      return Promise.reject(refreshError);
    } finally {
      isRefreshing = false;
    }
  }
);

export default client;
