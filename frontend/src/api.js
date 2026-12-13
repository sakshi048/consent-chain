import { authHeaders, clearSession, getSession } from "./session";

// service: "aa" (aggregator, :8082) or "bank" (bank-service, :8081). See vite.config.js proxies.
export async function api(service, path, { method = "GET", body, query, signal } = {}) {
  const url = `/api/${service}${path}${query ? "?" + new URLSearchParams(query) : ""}`;
  let response;
  try {
    response = await fetch(url, {
      method,
      headers: {
        ...(body ? { "Content-Type": "application/json" } : {}),
        ...(service === "aa" ? authHeaders() : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: signal || AbortSignal.timeout(20000),
    });
  } catch {
    throw new Error("The service could not be reached. Check that both services are running and try again.");
  }
  const raw = await response.text();
  let data;
  try { data = JSON.parse(raw); } catch { data = raw; }

  // Expired/invalid token on a protected AA call: drop session and go to login.
  const isLogin = path.endsWith("/auth/login");
  if (response.status === 401 && service === "aa" && !isLogin && getSession()) {
    clearSession();
    window.location.assign("/login");
  }
  if (!response.ok || data?.success === false)
    throw new Error(data?.message || data?.error || (typeof data === "string" && data) || `Request failed (${response.status})`);
  return data;
}
