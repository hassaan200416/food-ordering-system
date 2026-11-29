import { useCart } from "../../context/CartContext";
import { useAuth } from "../../context/AuthContext";
import { supabase } from "../../lib/supabase";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { useState } from "react";
import { Trash2, Plus, Minus, ShoppingCart } from "lucide-react";

export default function Cart() {
  const { cart, cartTotal, removeFromCart, updateQuantity, clearCart } =
    useCart();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);

  async function placeOrder() {
    if (cart.length === 0)
      return toast.error(
        "Your cart is empty. Please add items before placing an order.",
      );
    setLoading(true);
    try {
      const orderNumber = `ORD-${Date.now()}`;
      const { data: order, error } = await supabase
        .from("orders")
        .insert({
          order_number: orderNumber,
          customer_id: user.id,
          total_amount: cartTotal,
          status: "Placed",
        })
        .select()
        .single();

      if (error) throw error;

      const items = cart.map((i) => ({
        order_id: order.id,
        menu_item_id: i.id,
        name: i.name,
        price: i.price,
        quantity: i.quantity,
      }));

      const { error: itemsError } = await supabase
        .from("order_items")
        .insert(items);
      if (itemsError) throw itemsError;

      clearCart();
      toast.success(`Order placed! ID: ${orderNumber}`);
      navigate("/orders");
    } catch (err) {
      toast.error("Failed to place order. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  if (cart.length === 0)
    return (
      <div className="flex flex-col items-center justify-center py-24 text-gray-500">
        <ShoppingCart size={64} className="mb-4 opacity-30" />
        <h2 className="text-xl font-semibold text-gray-400 mb-2">
          Your cart is empty
        </h2>
        <p className="text-sm mb-6">Add items from the menu to get started</p>
        <button
          onClick={() => navigate("/")}
          className="bg-orange-500 hover:bg-orange-600 text-white font-semibold px-6 py-3 rounded-xl transition-colors"
        >
          Browse Menu
        </button>
      </div>
    );

  return (
    <div className="max-w-2xl mx-auto">
      <h1 className="text-3xl font-bold text-white mb-8">Your Cart</h1>
      <div className="space-y-4 mb-8">
        {cart.map((item) => (
          <div
            key={item.id}
            className="bg-gray-900 border border-gray-800 rounded-2xl p-5 flex items-center justify-between gap-4"
          >
            <div className="flex-1">
              <h3 className="font-semibold text-white">{item.name}</h3>
              <p className="text-orange-500 font-medium">Rs. {item.price}</p>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={() => updateQuantity(item.id, item.quantity - 1)}
                className="w-8 h-8 rounded-lg bg-gray-800 hover:bg-gray-700 flex items-center justify-center transition-colors"
              >
                <Minus size={14} className="text-white" />
              </button>
              <span className="text-white font-semibold w-6 text-center">
                {item.quantity}
              </span>
              <button
                onClick={() => updateQuantity(item.id, item.quantity + 1)}
                className="w-8 h-8 rounded-lg bg-gray-800 hover:bg-gray-700 flex items-center justify-center transition-colors"
              >
                <Plus size={14} className="text-white" />
              </button>
              <button
                onClick={() => removeFromCart(item.id)}
                className="w-8 h-8 rounded-lg bg-red-500/10 hover:bg-red-500/20 flex items-center justify-center ml-2 transition-colors"
              >
                <Trash2 size={14} className="text-red-400" />
              </button>
            </div>
            <div className="text-right w-24">
              <p className="text-white font-semibold">
                Rs. {item.price * item.quantity}
              </p>
            </div>
          </div>
        ))}
      </div>

      <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6">
        <div className="flex justify-between items-center mb-6">
          <span className="text-gray-400 font-medium">Total Amount</span>
          <span className="text-2xl font-bold text-orange-500">
            Rs. {cartTotal}
          </span>
        </div>
        <p className="text-xs text-gray-500 mb-4">
          Payment: Cash on delivery — confirmed by staff upon delivery
        </p>
        <button
          onClick={placeOrder}
          disabled={loading}
          className="w-full bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white font-semibold py-4 rounded-xl transition-colors text-lg"
        >
          {loading ? "Placing Order..." : "Place Order"}
        </button>
      </div>
    </div>
  );
}
