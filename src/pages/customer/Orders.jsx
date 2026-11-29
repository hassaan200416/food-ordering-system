import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import { useAuth } from "../../context/AuthContext";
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
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(null);
  const [reviews, setReviews] = useState({});
  const [rating, setRating] = useState({});
  const [comment, setComment] = useState({});

  useEffect(() => {
    fetchOrders();
    const channel = supabase
      .channel("orders-realtime")
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "orders" },
        fetchOrders,
      )
      .subscribe();
    return () => supabase.removeChannel(channel);
  }, [user]);

  async function fetchOrders() {
    const { data } = await supabase
      .from("orders")
      .select(`*, order_items(*)`)
      .eq("customer_id", user.id)
      .order("created_at", { ascending: false });
    setOrders(data || []);
    const { data: rev } = await supabase
      .from("reviews")
      .select("order_id")
      .eq("customer_id", user.id);
    const reviewed = {};
    rev?.forEach((r) => (reviewed[r.order_id] = true));
    setReviews(reviewed);
    setLoading(false);
  }

  async function submitReview(orderId) {
    if (!rating[orderId]) return toast.error("Please select a rating");
    const { error } = await supabase.from("reviews").insert({
      order_id: orderId,
      customer_id: user.id,
      rating: rating[orderId],
      comment: comment[orderId] || "",
    });
    if (error) return toast.error("Failed to submit review");
    toast.success("Review submitted!");
    setReviews((p) => ({ ...p, [orderId]: true }));
  }

  if (loading)
    return (
      <div className="flex justify-center py-20">
        <div className="w-10 h-10 border-4 border-orange-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );

  if (orders.length === 0)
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
      <div className="space-y-4">
        {orders.map((order) => (
          <div
            key={order.id}
            className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden"
          >
            <div
              className="p-5 flex items-center justify-between cursor-pointer"
              onClick={() =>
                setExpanded(expanded === order.id ? null : order.id)
              }
            >
              <div className="flex items-center gap-4">
                <div>
                  <p className="font-semibold text-white">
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
                  {order.status}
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
            </div>

            {expanded === order.id && (
              <div className="border-t border-gray-800 p-5">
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

                {order.status === "Delivered" && !reviews[order.id] && (
                  <div className="border-t border-gray-800 pt-4 mt-4">
                    <p className="text-sm font-medium text-white mb-3">
                      Rate your order
                    </p>
                    <div className="flex gap-1 mb-3">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <button
                          key={s}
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
                    <button
                      onClick={() => submitReview(order.id)}
                      className="bg-orange-500 hover:bg-orange-600 text-white text-sm font-semibold px-5 py-2 rounded-xl transition-colors"
                    >
                      Submit Review
                    </button>
                  </div>
                )}
                {order.status === "Delivered" && reviews[order.id] && (
                  <p className="text-green-400 text-sm mt-4 border-t border-gray-800 pt-4">
                    ✓ Review submitted
                  </p>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
