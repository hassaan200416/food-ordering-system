import { Outlet, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {
  ShoppingCart,
  UtensilsCrossed,
  ClipboardList,
  LogOut,
} from "lucide-react";
import { useCart } from "../context/CartContext";

export default function CustomerLayout() {
  const { profile, signOut } = useAuth();
  const { cartCount } = useCart();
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
            <span className="font-bold text-lg">FoodOrder</span>
          </div>
          <div className="flex items-center gap-6">
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                `flex items-center gap-1.5 text-sm font-medium transition-colors ${isActive ? "text-orange-500" : "text-gray-400 hover:text-white"}`
              }
            >
              <UtensilsCrossed size={16} /> Menu
            </NavLink>
            <NavLink
              to="/cart"
              className={({ isActive }) =>
                `flex items-center gap-1.5 text-sm font-medium transition-colors relative ${isActive ? "text-orange-500" : "text-gray-400 hover:text-white"}`
              }
            >
              <ShoppingCart size={16} /> Cart
              {cartCount > 0 && (
                <span className="absolute -top-2 -right-3 bg-orange-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center font-bold">
                  {cartCount}
                </span>
              )}
            </NavLink>
            <NavLink
              to="/orders"
              className={({ isActive }) =>
                `flex items-center gap-1.5 text-sm font-medium transition-colors ${isActive ? "text-orange-500" : "text-gray-400 hover:text-white"}`
              }
            >
              <ClipboardList size={16} /> My Orders
            </NavLink>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm text-gray-400">{profile?.full_name}</span>
            <button
              onClick={handleSignOut}
              className="flex items-center gap-1.5 text-sm text-gray-400 hover:text-red-400 transition-colors"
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
