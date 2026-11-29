import { useCallback, useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { supabase } from "../../lib/supabase";
import { useAuth } from "../../context/useAuth";
import toast from "react-hot-toast";
import { Star, ChevronDown, ChevronUp } from "lucide-react";

const STATUS_COLORS = {
  Placed: "bg-blue-500/20 text-blue-400",
  Accepted: "bg-yellow-500/20 text-yellow-400",
  Preparing: "bg-orange-500/20 text-orange-400",
  Ready: "bg-purple-500/20 text-purple-400",
  Delivered: "bg-green-500/20 text-green-400",
  Rejected: "bg-red-500/20 text-red-400",
};

export default function Orders() {
  const { user } = useAuth();
  const { state } = useLocation();
  const confirmation = state?.confirmation?.customer_id === user.id ? state.confirmation : null;
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(confirmation?.id ?? null);
  const [error, setError] = useState("");
  const [reviewError, setReviewError] = useState("");
  const [rating, setRating] = useState({});
  const [comment, setComment] = useState({});

  const fetchOrders = useCallback(async () => {
    const { data, error } = await supabase
      .from("orders")
      .select("*, order_items(*), reviews(rating, comment, created_at)")
      .eq("customer_id", user.id)
      .order("created_at", { ascending: false });
    setError(error ? "Orders could not be loaded. Try again." : "");
    setOrders(data || []);
    setLoading(false);
  }, [user.id]);

  useEffect(() => {
    const initial = window.setTimeout(fetchOrders, 0);
    const channel = supabase
      .channel("orders-realtime")
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "orders", filter: "customer_id=eq." + user.id },
        fetchOrders,
      )
      .subscribe((status) => { if (status === "SUBSCRIBED") fetchOrders(); });
    const poll = window.setInterval(fetchOrders, 15000);
    return () => { window.clearTimeout(initial); window.clearInterval(poll); supabase.removeChannel(channel); };
  }, [fetchOrders, user.id]);


  async function submitReview(orderId) {
    if (!rating[orderId]) return setReviewError("Select a star rating.");
    setReviewError("");
    const { data: review, error } = await supabase.from("reviews").insert({
      order_id: orderId,
      customer_id: user.id,
      rating: rating[orderId],
      comment: comment[orderId]?.trim() || null,
    }).select("rating, comment, created_at").single();
    if (error) return setReviewError(error.code === "23505" ? "This order already has a review." : "Could not submit your review. Try again.");
    toast.success("Review submitted!");
    setOrders((previous) => previous.map((order) =>
      order.id === orderId ? { ...order, reviews: review } : order,
    ));
  }

  if (loading)
    return (
      <div className="flex justify-center py-20">
        <div className="w-10 h-10 border-4 border-orange-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );

  if (error) return <button onClick={fetchOrders} className="text-red-400">{error}</button>;

  if (orders.length === 0 && !confirmation)
    return (
      <div className="text-center py-24 text-gray-500">
        <p className="text-xl font-semibold text-gray-400 mb-2">
          No orders yet
        </p>
        <p className="text-sm">
          Your orders will appear here once you place one
        </p>
      </div>
    );

  return (
    <div>
      <h1 className="text-3xl font-bold text-white mb-8">My Orders</h1>
      {confirmation && <section role="status" className="mb-6 rounded-2xl border border-green-600/40 bg-green-950/40 p-5">
        <h2 className="text-xl font-semibold text-green-300">Order placed</h2>
        <p className="mt-2 break-all text-gray-200">{confirmation.order_number}</p>
        <p className="mt-1 text-gray-300">Estimated preparation time is {confirmation.estimated_minutes} minutes. Pay cash when you receive your order.</p>
      </section>}
      <div className="space-y-4">
        {orders.map((order) => {
          const review = Array.isArray(order.reviews) ? order.reviews[0] : order.reviews;
          return (
            <div
              key={order.id}
              className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden"
            >
              <button
                type="button"
                aria-expanded={expanded === order.id}
                className="p-5 w-full text-left flex items-center justify-between cursor-pointer"
                onClick={() =>
                  setExpanded(expanded === order.id ? null : order.id)
                }
              >
                <div className="flex items-center gap-4">
                  <div>
                    <p className="font-semibold text-white break-all">
                      {order.order_number}
                    </p>
                    <p className="text-sm text-gray-400">
                      {new Date(order.created_at).toLocaleDateString("en-PK", {
                        dateStyle: "medium",
                      })}
                    </p>
                  </div>
                  <span
                    className={`text-xs font-semibold px-3 py-1 rounded-full ${STATUS_COLORS[order.status]}`}
                  >
                    {order.status === "Ready" ? "Ready for Pickup" : order.status}
                  </span>
                </div>
                <div className="flex items-center gap-4">
                  <span className="text-orange-500 font-bold">
                    Rs. {order.total_amount}
                  </span>
                  {expanded === order.id ? (
                    <ChevronUp size={18} className="text-gray-400" />
                  ) : (
                    <ChevronDown size={18} className="text-gray-400" />
                  )}
                </div>
              </button>
              {expanded === order.id && (
                <div className="border-t border-gray-800 p-5">
                  {order.rejection_reason && <p className="mb-3 text-red-300">{order.rejection_reason}</p>}
                  {order.paid_at && <p className="mb-3 text-green-400">Cash payment received</p>}
                  <div className="space-y-2 mb-4">
                    {order.order_items?.map((item) => (
                      <div key={item.id} className="flex justify-between text-sm">
                        <span className="text-gray-300">
                          {item.name} x{item.quantity}
                        </span>
                        <span className="text-gray-400">
                          Rs. {item.price * item.quantity}
                        </span>
                      </div>
                    ))}
                  </div>
                  {order.status === "Delivered" && !review && (
                    <div className="border-t border-gray-800 pt-4 mt-4">
                      <p className="text-sm font-medium text-white mb-3">
                        Rate your order
                      </p>
                      <div className="flex gap-1 mb-3">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <button
                            key={s}
                            aria-label={s + " stars"}
                            aria-pressed={rating[order.id] === s}
                            onClick={() =>
                              setRating((p) => ({ ...p, [order.id]: s }))
                            }
                          >
                            <Star
                              size={24}
                              className={
                                s <= (rating[order.id] || 0)
                                  ? "text-orange-500 fill-orange-500"
                                  : "text-gray-600"
                              }
                            />
                          </button>
                        ))}
                      </div>
                      <input
                        aria-label="Optional review"
                        maxLength={1000}
                        value={comment[order.id] || ""}
                        onChange={(e) =>
                          setComment((p) => ({
                            ...p,
                            [order.id]: e.target.value,
                          }))
                        }
                        placeholder="Leave a review (optional)"
                        className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-2.5 text-white text-sm placeholder-gray-500 focus:outline-none focus:border-orange-500 mb-3"
                      />
                      {reviewError && <p role="alert" className="mb-3 text-red-400">{reviewError}</p>}
                      <button
                        onClick={() => submitReview(order.id)}
                        className="bg-orange-500 hover:bg-orange-600 text-white text-sm font-semibold px-5 py-2 rounded-xl transition-colors"
                      >
                        Submit Review
                      </button>
                    </div>
                  )}
                  {review && (
                    <section className="mt-4 border-t border-gray-800 pt-4">
                      <h3 className="font-semibold text-white">Your review</h3>
                      <p className="mt-1 text-orange-400">{review.rating} out of 5 stars</p>
                      {review.comment && <p className="mt-2 whitespace-pre-wrap break-words text-gray-300">{review.comment}</p>}
                    </section>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
