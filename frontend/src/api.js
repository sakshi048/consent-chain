import { authHeaders, clearSession, getSession } from "./session.js";

// service: "aa" (aggregator, :8082) or "bank" (bank-service, :8081). See vite.config.js proxies.
export async function api(service, path, { method = "GET", body, query, signal } = {}) {
  const url = `/api/${service}${path}${query ? "?" + new URLSearchParams(query) : ""}`;
  let response;
  let raw;
  const isLogin = path.endsWith("/auth/login");
  const loginService = service === "bank" ? "Bank service (8081)" : "Aggregator service (8082)";
  const timeout = AbortSignal.timeout(isLogin || path.endsWith("/execute") ? 60000 : 20000);
  try {
    response = await fetch(url, {
      method,
      headers: {
        ...(body ? { "Content-Type": "application/json" } : {}),
        ...(service === "aa" ? authHeaders() : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    });
    raw = await response.text();
  } catch (error) {
    if (signal?.aborted) throw error;
    if (error.name === "TimeoutError" || timeout.aborted) {
      if (isLogin) throw new Error("Sign-in timed out. Check that the " + loginService + " is ready, then try signing in again.", { cause: error });
      if (path.endsWith("/quote")) throw new Error("EMI calculation timed out. Please calculate again.", { cause: error });
      throw new Error(method === "GET"
        ? "The request timed out. Please refresh and try again."
        : "Confirmation timed out. Check the latest status before retrying.", { cause: error });
    }
    throw new Error("The service could not be reached. Check your connection and try again.", { cause: error });
  }
  if (isLogin && response.status >= 500) throw new Error("Sign-in unavailable. Check the " + loginService + " and try again.");
  let data;
  try { data = JSON.parse(raw); } catch { data = raw; }

  // Expired/invalid token on a protected AA call: drop session and go to login.
  const linkExpired = path === "/aa/accounts/authorization/exchange" && data?.code === "BANK_LINK_EXPIRED";
  if (response.status === 401 && service === "aa" && !isLogin && !linkExpired && getSession()) {
    clearSession();
    window.location.assign("/login");
  }
  if (!response.ok || data?.success === false)
    throw Object.assign(new Error(data?.message || data?.error || (typeof data === "string" && data) || `Request failed (${response.status})`), { status: response.status });
  return data;
}
