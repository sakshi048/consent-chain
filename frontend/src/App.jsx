import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

import Login from "./components/Login";
import Signup from "./components/Signup";
import FipDashboard from "./pages/FipDashboard";
import FiuDashboard from "./pages/FiuDashboard";
import FiuCreateRequest from "./pages/FiuCreateRequest";
import AdminDashboard from "./pages/AdminDashboard";
import AaDashboard from "./pages/AaDashboard";
import BankAuthorizationCallback from "./pages/BankAuthorizationCallback";
import RequireRole from "./components/RequireRole";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />

        <Route path="/login" element={<Login />} />

        <Route path="/signup" element={<Signup />} />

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
    </BrowserRouter>
  );
}

export default App;
