import { lazy, Suspense } from "react";
import RequireRole from "./components/RequireRole";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

import Login from "./components/Login";
const Signup = lazy(() => import("./components/Signup"));
const FipDashboard = lazy(() => import("./pages/FipDashboard"));
const FiuDashboard = lazy(() => import("./pages/FiuDashboard"));
const FiuCreateRequest = lazy(() => import("./pages/FiuCreateRequest"));
const AdminDashboard = lazy(() => import("./pages/AdminDashboard"));
const AaDashboard = lazy(() => import("./pages/AaDashboard"));
const BankAuthorizationCallback = lazy(() => import("./pages/BankAuthorizationCallback"));


function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<p role="status" className="p-6 text-slate-600">Opening portal…</p>}>
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />

        <Route path="/login" element={<Login />} />

        <Route path="/signup" element={import.meta.env.DEV ? <Signup /> : <Navigate to="/login" replace />} />

        <Route path="/admin" element={<RequireRole role="ADMIN"><AdminDashboard /></RequireRole>} />

        <Route path="/admin/dashboard" element={<RequireRole role="ADMIN"><AdminDashboard /></RequireRole>} />

        <Route path="/fip/dashboard" element={<RequireRole role="FIP"><FipDashboard /></RequireRole>} />
        <Route path="/fip/requests" element={<RequireRole role="FIP"><FipDashboard /></RequireRole>} />
        <Route path="/fip/requests/:requestId" element={<RequireRole role="FIP"><FipDashboard /></RequireRole>} />

        <Route path="/fiu/dashboard" element={<RequireRole role="FIU"><FiuDashboard /></RequireRole>} />
        <Route path="/fiu/requests" element={<RequireRole role="FIU"><FiuDashboard /></RequireRole>} />
        <Route path="/fiu/requests/:requestId" element={<RequireRole role="FIU"><FiuDashboard /></RequireRole>} />
        <Route path="/fiu/requests/:requestId/data" element={<RequireRole role="FIU"><FiuDashboard /></RequireRole>} />
        <Route path="/fiu/applications" element={<RequireRole role="FIU"><FiuCreateRequest /></RequireRole>} />
        <Route path="/fiu/requests/new" element={<RequireRole role="FIU"><FiuCreateRequest /></RequireRole>} />

        <Route path="/aa/dashboard" element={<RequireRole role="USER"><AaDashboard /></RequireRole>} />
        <Route path="/aa/bank-callback" element={<RequireRole role="USER"><BankAuthorizationCallback /></RequireRole>} />

        <Route
          path="*"
          element={<Navigate to="/login" replace />}
        />
      </Routes>
      </Suspense>
    </BrowserRouter>
  );
}

export default App;
