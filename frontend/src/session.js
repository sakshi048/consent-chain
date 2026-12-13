// Single place that knows how the login session is stored (tab-scoped).
const KEY = "cc-session";
export function getSession() {
  try { return JSON.parse(sessionStorage.getItem(KEY) || "null"); } catch { return null; }
}
export function setSession(session) { sessionStorage.setItem(KEY, JSON.stringify(session)); }
export function clearSession() { sessionStorage.removeItem(KEY); }
export function authHeaders() {
  const token = getSession()?.accessToken;
  return token ? { Authorization: `Bearer ${token}` } : {};
}
export function homeFor(role) {
  if (role === "ADMIN") return "/admin";
  if (role === "FIP") return "/fip/dashboard";
  if (role === "FIU") return "/fiu/dashboard";
  if (role === "USER") return "/aa/dashboard";
  return "/login";
}
