import { useCallback, useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import toast from "react-hot-toast";

const STATUS_COLORS = {
  Placed: "bg-blue-500/20 text-blue-400 border-blue-500/30",
  Accepted: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30",
  Preparing: "bg-orange-500/20 text-orange-400 border-orange-500/30",
  Ready: "bg-purple-500/20 text-purple-400 border-purple-500/30",
  Delivered: "bg-green-500/20 text-green-400 border-green-500/30",
  Rejected: "bg-red-500/20 text-red-400 border-red-500/30",
};

const NEXT_STATUS = {
  Placed: "Accepted",
  Accepted: "Preparing",
  Preparing: "Ready",
  Ready: "Delivered",
};

export default function StaffOrders() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [filter, setFilter] = useState("active");

  const fetchOrders = useCallback(async () => {
    const { data, error } = await supabase
      .from("orders")
      .select(`*, order_items(*), profiles(full_name, phone)`)
      .order("created_at", { ascending: false });
    setErrorMessage(error ? "Orders could not be loaded." : "");
    if (!error) setOrders(data);
    setLoading(false);
  }, []);

  useEffect(() => {
    const initial = window.setTimeout(fetchOrders, 0);
    const channel = supabase
      .channel("staff-orders")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "orders" },
        fetchOrders,
      )
      .subscribe((status) => { if (status === "SUBSCRIBED") fetchOrders(); });
    const poll = window.setInterval(fetchOrders, 15000);
    return () => { window.clearTimeout(initial); window.clearInterval(poll); supabase.removeChannel(channel); };
  }, [fetchOrders]);


  async function updateStatus(orderId, status) {
    const { error } = await supabase
      .rpc("advance_canteen_order", { p_order: orderId, p_status: status });
    await fetchOrders();
    if (error) return toast.error(error.message);
    toast.success(`Order marked as ${status}`);
  }

  const active = ["Placed", "Accepted", "Preparing", "Ready"];
  const displayed =
    filter === "active"
      ? orders.filter((o) => active.includes(o.status))
      : orders.filter((o) => !active.includes(o.status));

  if (loading)
    return (
      <div className="flex justify-center py-20">
        <div className="w-10 h-10 border-4 border-orange-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold text-white">Orders</h1>
          <p className="text-gray-400 mt-1">
            {orders.filter((o) => active.includes(o.status)).length} active
            orders
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setFilter("active")}
            className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors ${filter === "active" ? "bg-orange-500 text-white" : "bg-gray-900 text-gray-400 border border-gray-700"}`}
          >
            Active
          </button>
          <button
            onClick={() => setFilter("done")}
            className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors ${filter === "done" ? "bg-orange-500 text-white" : "bg-gray-900 text-gray-400 border border-gray-700"}`}
          >
            Completed
          </button>
        </div>
      </div>

      {errorMessage && <p role="alert" className="mb-4 text-red-400">{errorMessage}</p>}
      {displayed.length === 0 ? (
        <div className="text-center py-16 text-gray-500">
          <p className="text-lg">
            No {filter === "active" ? "active" : "completed"} orders
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {displayed.map((order) => (
            <div
              key={order.id}
              className={`bg-gray-900 border rounded-2xl p-5 ${STATUS_COLORS[order.status]?.includes("border") ? "" : "border-gray-800"}`}
            >
              <div className="flex justify-between items-start mb-4">
                <div>
                  <p className="font-bold text-white text-lg break-all">
                    {order.order_number}
                  </p>
                  <p className="text-sm text-gray-400">
                    {order.profiles?.full_name}
                  </p>
                  <p className="text-xs text-gray-500">
                    {new Date(order.created_at).toLocaleTimeString("en-PK", {
                      timeStyle: "short",
                    })}
                  </p>
                </div>
                <span
                  className={`text-xs font-semibold px-3 py-1 rounded-full border ${STATUS_COLORS[order.status]}`}
                >
                  {order.status === "Ready" ? "Ready for Pickup" : order.status}
                </span>
              </div>

              <div className="space-y-1.5 mb-4 border-t border-gray-800 pt-4">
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
                <div className="flex justify-between font-semibold text-white pt-2 border-t border-gray-800">
                  <span>Total</span>
                  <span className="text-orange-500">
                    Rs. {order.total_amount}
                  </span>
                </div>
              </div>

              {order.status === "Placed" && (
                <p className="mb-2 text-sm text-gray-300">Respond by {new Date(new Date(order.created_at).getTime() + 300000).toLocaleTimeString("en-PK", { timeZone: "Asia/Karachi", timeStyle: "medium" })} PKT</p>
              )}
              {order.status === "Placed" && (
                <div className="flex gap-3">
                  <button
                    onClick={() => updateStatus(order.id, "Accepted")}
                    className="flex-1 bg-green-500 hover:bg-green-600 text-white font-semibold py-2.5 rounded-xl transition-colors text-sm"
                  >
                    Accept
                  </button>
                  <button
                    onClick={() => updateStatus(order.id, "Rejected")}
                    className="flex-1 bg-red-500/10 hover:bg-red-500/20 text-red-400 font-semibold py-2.5 rounded-xl transition-colors text-sm border border-red-500/20"
                  >
                    Reject
                  </button>
                </div>
              )}

              {NEXT_STATUS[order.status] && order.status !== "Placed" && (
                <button
                  onClick={() =>
                    updateStatus(order.id, NEXT_STATUS[order.status])
                  }
                  className="w-full bg-orange-500 hover:bg-orange-600 text-white font-semibold py-2.5 rounded-xl transition-colors text-sm"
                >
                  {order.status === "Ready" ? "Confirm cash received and deliver" : order.status === "Preparing" ? "Mark ready for pickup" : "Start preparing"}
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
