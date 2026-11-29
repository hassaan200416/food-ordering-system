import { useCart } from "../../context/useCart";
import { supabase } from "../../lib/supabase";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { useRef, useState } from "react";
import { Trash2, Plus, Minus, ShoppingCart } from "lucide-react";

function EmptyCart({ browseMenu }) {
  const [attemptedCheckout, setAttemptedCheckout] = useState(false);

  return (
    <div className="flex flex-col items-center justify-center py-24 text-gray-400">
      <ShoppingCart size={64} className="mb-4 opacity-30" aria-hidden="true" />
      <h1 className="mb-6 text-xl font-semibold text-white">Your cart is empty</h1>
      <div className="flex flex-wrap justify-center gap-3">
        <button
          type="button"
          onClick={browseMenu}
          className="rounded-xl border border-gray-700 px-6 py-3 font-semibold text-white hover:bg-gray-800"
        >
          Browse Menu
        </button>
        <button
          type="button"
          onClick={() => setAttemptedCheckout(true)}
          className="rounded-xl bg-orange-500 px-6 py-3 font-semibold text-white hover:bg-orange-600"
        >
          Place Order
        </button>
      </div>
      {attemptedCheckout && (
        <p role="alert" className="mt-4 text-center text-red-400">
          Your cart is empty. Please add items before placing an order.
        </p>
      )}
    </div>
  );
}

export default function Cart() {
  const { cart, cartTotal, removeFromCart, updateQuantity, clearCart, refreshPrices } =
    useCart();
  const request = useRef(null);
  const placing = useRef(false);
  const [errorMessage, setErrorMessage] = useState("");
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);

  async function updateCartPrices() {
    const { data } = await supabase.from("menu_items").select("id, price")
      .in("id", cart.map(({ id }) => id)).eq("is_available", true).is("archived_at", null);
    if (data) refreshPrices(data);
  }

  async function placeOrder() {
    if (!cart.length || placing.current) return;
    placing.current = true;
    setLoading(true);
    setErrorMessage("");
    const items = cart.map(({ id, quantity, price }) => ({ id, quantity, expected_price: Number(price) }));
    const signature = JSON.stringify(items);
    if (request.current?.signature !== signature) {
      request.current = { signature, id: crypto.randomUUID() };
    }
    try {
      const { data, error } = await supabase.rpc("place_canteen_order", {
        p_request: request.current.id, p_items: items,
      });
      if (error) throw error;
      clearCart();
      toast.success("Order placed");
      navigate("/my-orders", { state: { confirmation: data } });
    } catch (error) {
      if (error.code === "P0002") await updateCartPrices();
      setErrorMessage(["P0001", "P0002"].includes(error.code) ? error.message : "Could not confirm your order. Try again.");
    } finally {
      placing.current = false;
      setLoading(false);
    }
  }

  if (cart.length === 0) return <EmptyCart browseMenu={() => navigate("/menu")} />;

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
                aria-label={"Decrease " + item.name + " quantity"}
                disabled={loading}
                onClick={() => updateQuantity(item.id, item.quantity - 1)}
                className="w-8 h-8 rounded-lg bg-gray-800 hover:bg-gray-700 flex items-center justify-center transition-colors"
              >
                <Minus size={14} className="text-white" />
              </button>
              <span className="text-white font-semibold w-6 text-center">
                {item.quantity}
              </span>
              <button
                aria-label={"Increase " + item.name + " quantity"}
                disabled={loading || item.quantity >= 99}
                onClick={() => updateQuantity(item.id, item.quantity + 1)}
                className="w-8 h-8 rounded-lg bg-gray-800 hover:bg-gray-700 flex items-center justify-center transition-colors"
              >
                <Plus size={14} className="text-white" />
              </button>
              <button
                aria-label={"Remove " + item.name}
                disabled={loading}
                onClick={() => removeFromCart(item.id)}
                className="w-8 h-8 rounded-lg bg-red-500/10 hover:bg-red-500/20 flex items-center justify-center ml-2 transition-colors"
              >
                <Trash2 size={14} className="text-red-400" />
              </button>
            </div>
            <div className="text-right w-24">
              <p className="text-white font-semibold">
                Rs. {Number((item.price * item.quantity).toFixed(2))}
              </p>
            </div>
          </div>
        ))}
      </div>

      <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6">
        <div className="flex justify-between items-center mb-6">
          <span className="text-gray-400 font-medium">Total Amount</span>
          <span className="text-2xl font-bold text-orange-500">
            Rs. {Number(cartTotal.toFixed(2))}
          </span>
        </div>
        <p className="text-xs text-gray-500 mb-4">
          Payment: Cash on delivery — confirmed by staff upon delivery
        </p>
        {errorMessage && <p role="alert" className="mb-4 text-red-400">{errorMessage}</p>}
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
