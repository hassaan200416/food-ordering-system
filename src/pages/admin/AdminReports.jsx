import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { TrendingUp, ShoppingBag, DollarSign, Users } from "lucide-react";

export default function AdminReports() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [range, setRange] = useState(7);

  useEffect(() => {
    fetchData();
  }, [range]);

  async function fetchData() {
    setLoading(true);
    const from = new Date();
    from.setDate(from.getDate() - range);
    const { data } = await supabase
      .from("orders")
      .select(`*, order_items(*)`)
      .gte("created_at", from.toISOString())
      .order("created_at");
    setOrders(data || []);
    setLoading(false);
  }

  const delivered = orders.filter((o) => o.status === "Delivered");
  const totalRevenue = delivered.reduce(
    (s, o) => s + Number(o.total_amount),
    0,
  );
  const totalOrders = orders.length;

  const dailyData = orders.reduce((acc, o) => {
    const day = new Date(o.created_at).toLocaleDateString("en-PK", {
      month: "short",
      day: "numeric",
    });
    const existing = acc.find((a) => a.date === day);
    if (existing) {
      existing.orders++;
      existing.revenue += Number(o.total_amount);
    } else acc.push({ date: day, orders: 1, revenue: Number(o.total_amount) });
    return acc;
  }, []);

  const itemFreq = {};
  orders.forEach((o) =>
    o.order_items?.forEach((i) => {
      itemFreq[i.name] = (itemFreq[i.name] || 0) + i.quantity;
    }),
  );
  const topItems = Object.entries(itemFreq)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  const stats = [
    {
      label: "Total Orders",
      value: totalOrders,
      icon: ShoppingBag,
      color: "text-blue-400",
    },
    {
      label: "Delivered",
      value: delivered.length,
      icon: TrendingUp,
      color: "text-green-400",
    },
    {
      label: "Total Revenue",
      value: `Rs. ${totalRevenue.toLocaleString()}`,
      icon: DollarSign,
      color: "text-orange-400",
    },
    {
      label: "Avg Order",
      value: totalOrders
        ? `Rs. ${Math.round(totalRevenue / totalOrders)}`
        : "Rs. 0",
      icon: Users,
      color: "text-purple-400",
    },
  ];

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold text-white">Reports</h1>
          <p className="text-gray-400 mt-1">Overview of system activity</p>
        </div>
        <div className="flex gap-2">
          {[7, 14, 30].map((d) => (
            <button
              key={d}
              onClick={() => setRange(d)}
              className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors ${range === d ? "bg-orange-500 text-white" : "bg-gray-900 text-gray-400 border border-gray-700"}`}
            >
              {d}d
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {stats.map((s) => (
          <div
            key={s.label}
            className="bg-gray-900 border border-gray-800 rounded-2xl p-5"
          >
            <s.icon size={22} className={`${s.color} mb-3`} />
            <p className="text-2xl font-bold text-white">{s.value}</p>
            <p className="text-gray-400 text-sm mt-1">{s.label}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-gray-900 border border-gray-800 rounded-2xl p-6">
          <h2 className="text-lg font-semibold text-white mb-6">
            Daily Orders
          </h2>
          {loading ? (
            <div className="flex justify-center py-10">
              <div className="w-8 h-8 border-4 border-orange-500 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={dailyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                <XAxis
                  dataKey="date"
                  tick={{ fill: "#9ca3af", fontSize: 12 }}
                />
                <YAxis tick={{ fill: "#9ca3af", fontSize: 12 }} />
                <Tooltip
                  contentStyle={{
                    background: "#111827",
                    border: "1px solid #374151",
                    borderRadius: 12,
                  }}
                  labelStyle={{ color: "#fff" }}
                />
                <Bar dataKey="orders" fill="#f97316" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6">
          <h2 className="text-lg font-semibold text-white mb-6">Top Items</h2>
          {topItems.length === 0 ? (
            <p className="text-gray-500 text-sm">No data yet</p>
          ) : (
            <div className="space-y-4">
              {topItems.map(([name, count], i) => (
                <div key={name}>
                  <div className="flex justify-between text-sm mb-1.5">
                    <span className="text-gray-300 font-medium">{name}</span>
                    <span className="text-gray-400">{count} orders</span>
                  </div>
                  <div className="h-2 bg-gray-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-orange-500 rounded-full"
                      style={{ width: `${(count / topItems[0][1]) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
