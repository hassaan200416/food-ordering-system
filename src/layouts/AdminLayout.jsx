import { Outlet, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/useAuth";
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
        <div className="max-w-6xl mx-auto px-4 py-3 min-h-16 flex flex-wrap gap-3 items-center justify-between">
          <div className="flex items-center gap-2">
            <UtensilsCrossed className="text-orange-500" size={24} />
            <span className="font-bold text-lg">Admin Panel</span>
          </div>
          <div className="flex flex-wrap items-center gap-4 sm:gap-6">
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
            <NavLink to="/admin/reviews" className={({ isActive }) => isActive ? "text-orange-400" : "text-gray-400 hover:text-white"}>Reviews</NavLink>
            <NavLink to="/admin/settings" className={({ isActive }) => isActive ? "text-orange-400" : "text-gray-400 hover:text-white"}>Settings</NavLink>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm text-gray-400">{profile?.full_name}</span>
            <button
              aria-label="Sign out"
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
