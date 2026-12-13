import { Navigate } from "react-router-dom";
import { getSession } from "../session";

export default function RequireRole({ role, children }) {
  const s = getSession();
  if (!s?.accessToken) return <Navigate to="/login" replace />;
  if (s.role !== role) return <Navigate to="/login" replace />;
  return children;
}
