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

const dateInPakistan = (date) => new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Karachi", year: "numeric", month: "2-digit", day: "2-digit",
}).format(date);

export default function AdminReports() {
  const [dates, setDates] = useState(() => ({
    from: dateInPakistan(new Date(Date.now() - 6 * 86400000)),
    to: dateInPakistan(new Date()),
  }));
  const [range, setRange] = useState(dates);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    supabase.rpc("canteen_report", { p_from: range.from, p_to: range.to })
      .abortSignal(controller.signal).then(({ data, error }) => {
        if (controller.signal.aborted) return;
        setErrorMessage(error ? error.message : "");
        setReport(data);
        setLoading(false);
      });
    return () => controller.abort();
  }, [range]);

  function generate(event) {
    event.preventDefault();
    if (!dates.from || !dates.to || dates.to < dates.from) {
      setErrorMessage("Select a start date on or before the end date.");
      return;
    }
    setLoading(true);
    setErrorMessage("");
    setReport(null);
    setRange({ ...dates });
  }

  const totalOrders = report?.totalOrders ?? 0;
  const totalRevenue = report?.revenue ?? 0;
  const delivered = report?.delivered ?? 0;
  const dailyData = report?.daily ?? [];
  const topItems = report?.popular ?? [];
  const stats = [
    {
      label: "Total Orders",
      value: totalOrders,
      icon: ShoppingBag,
      color: "text-blue-400",
    },
    {
      label: "Delivered",
      value: delivered,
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
      value: delivered
        ? `Rs. ${Math.round(totalRevenue / delivered)}`
        : "Rs. 0",
      icon: Users,
      color: "text-purple-400",
    },
  ];

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-bold text-white">Reports</h1>
          <p className="text-gray-400 mt-1">Overview of system activity</p>
        </div>
        <form noValidate onSubmit={generate} className="flex flex-wrap items-end gap-3">
          <label className="text-sm text-gray-300">From<input type="date" value={dates.from} onChange={(event) => setDates({ ...dates, from: event.target.value })} className="mt-1 block rounded-lg border border-gray-700 bg-gray-800 px-3 py-2 text-white" /></label>
          <label className="text-sm text-gray-300">To<input type="date" value={dates.to} onChange={(event) => setDates({ ...dates, to: event.target.value })} className="mt-1 block rounded-lg border border-gray-700 bg-gray-800 px-3 py-2 text-white" /></label>
          <button className="rounded-lg bg-orange-600 px-4 py-2 font-medium">Generate report</button>
        </form>
      </div>
      {errorMessage && <p role="alert" className="mb-4 text-red-400">{errorMessage}</p>}
      {loading && <p role="status" className="mb-4 text-gray-300">Generating report…</p>}
      {report && <>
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
              {topItems.map(({ name, quantity }) => (
                <div key={name}>
                  <div className="flex justify-between text-sm mb-1.5">
                    <span className="text-gray-300 font-medium">{name}</span>
                    <span className="text-gray-400">{quantity} sold or ordered</span>
                  </div>
                  <div className="h-2 bg-gray-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-orange-500 rounded-full"
                      style={{ width: `${(quantity / topItems[0].quantity) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      </>}
    </div>
  );
}
