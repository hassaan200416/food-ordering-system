import { lazy, Suspense } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { useAuth } from "./context/useAuth";
import Login from "./pages/Login";
import Register from "./pages/Register";
import CustomerLayout from "./layouts/CustomerLayout";
import StaffLayout from "./layouts/StaffLayout";
import AdminLayout from "./layouts/AdminLayout";

const Menu = lazy(() => import("./pages/customer/Menu"));
const Cart = lazy(() => import("./pages/customer/Cart"));
const Orders = lazy(() => import("./pages/customer/Orders"));
const Profile = lazy(() => import("./pages/customer/Profile"));
const StaffOrders = lazy(() => import("./pages/staff/StaffOrders"));
const StaffMenu = lazy(() => import("./pages/staff/StaffMenu"));
const AdminUsers = lazy(() => import("./pages/admin/AdminUsers"));
const AdminSettings = lazy(() => import("./pages/admin/AdminSettings"));
const AdminReviews = lazy(() => import("./pages/admin/AdminReviews"));
const AdminReports = lazy(() => import("./pages/admin/AdminReports"));

function ProtectedRoute({ children, allowedRoles }) {
  const { user, profile, loading, profileError, refreshProfile } = useAuth();
  if (loading)
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-950">
        <div className="w-10 h-10 border-4 border-orange-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  if (user && profileError) return <button className="p-8 text-red-700" onClick={refreshProfile}>{profileError}</button>;
  if (!user) return <Navigate to="/login" replace />;
  if (allowedRoles && !allowedRoles.includes(profile?.role))
    return <Navigate to={profile?.role === "admin" ? "/admin" : profile?.role === "staff" ? "/staff" : "/login"} replace />;
  return children;
}

export default function App() {
  return (
    <Suspense fallback={<p role="status" className="p-8">Loading…</p>}>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />

        <Route
          path="/"
          element={
            <ProtectedRoute allowedRoles={["customer"]}>
              <CustomerLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Menu />} />
          <Route path="menu" element={<Menu />} />
          <Route path="dashboard" element={<Menu dashboard />} />
          <Route path="my-orders" element={<Orders />} />
          <Route path="profile" element={<Profile />} />
          <Route path="cart" element={<Cart />} />
          <Route path="orders" element={<Orders />} />
        </Route>

        <Route
          path="/staff"
          element={
            <ProtectedRoute allowedRoles={["staff"]}>
              <StaffLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<StaffOrders />} />
          <Route path="menu" element={<StaffMenu />} />
        </Route>

        <Route
          path="/admin"
          element={
            <ProtectedRoute allowedRoles={["admin"]}>
              <AdminLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<AdminReports />} />
          <Route path="settings" element={<AdminSettings />} />
          <Route path="reviews" element={<AdminReviews />} />
          <Route path="users" element={<AdminUsers />} />
        </Route>

        <Route path="/staff-dashboard" element={<Navigate to="/staff" replace />} />
        <Route path="/staff-dashboard/menu" element={<Navigate to="/staff/menu" replace />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </Suspense>
  );
}
