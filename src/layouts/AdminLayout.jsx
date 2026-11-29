import { Outlet, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { BarChart3, Users, LogOut, UtensilsCrossed } from "lucide-react";

export default function AdminLayout() {
  const { profile, signOut } = useAuth();
  const navigate = useNavigate();

  async function handleSignOut() {
    await signOut();
    navigate("/login");
  }

  return (
    <div className="min-h-screen bg-gray-950 text-white">
      <nav className="bg-gray-900 border-b border-gray-800 sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <UtensilsCrossed className="text-orange-500" size={24} />
            <span className="font-bold text-lg">Admin Panel</span>
          </div>
          <div className="flex items-center gap-6">
            <NavLink
              to="/admin"
              end
              className={({ isActive }) =>
                `flex items-center gap-1.5 text-sm font-medium transition-colors ${isActive ? "text-orange-500" : "text-gray-400 hover:text-white"}`
              }
            >
              <BarChart3 size={16} /> Reports
            </NavLink>
            <NavLink
              to="/admin/users"
              className={({ isActive }) =>
                `flex items-center gap-1.5 text-sm font-medium transition-colors ${isActive ? "text-orange-500" : "text-gray-400 hover:text-white"}`
              }
            >
              <Users size={16} /> Users
            </NavLink>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm text-gray-400">{profile?.full_name}</span>
            <button
              onClick={handleSignOut}
              className="text-gray-400 hover:text-red-400 transition-colors"
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </nav>
      <main className="max-w-6xl mx-auto px-4 py-8">
        <Outlet />
      </main>
    </div>
  );
}
