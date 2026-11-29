import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import { useAuth } from "../../context/useAuth";
import toast from "react-hot-toast";
import { Search } from "lucide-react";

const ROLE_COLORS = {
  customer: "bg-blue-500/20 text-blue-400",
  staff: "bg-orange-500/20 text-orange-400",
  admin: "bg-purple-500/20 text-purple-400",
};

export default function AdminUsers() {
  const { user } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  useEffect(() => {
    supabase
      .from("profiles")
      .select("*")
      .order("created_at", { ascending: false })
      .then(({ data, error }) => {
        if (error) toast.error("Could not load registered users.");
        setUsers(data || []);
        setLoading(false);
      });
  }, []);

  async function changeRole(id, role) {
    const { error } = await supabase
      .rpc("set_canteen_role", { p_user: id, p_role: role });
    if (error) return toast.error("Failed to update role");
    toast.success("Role updated");
    setUsers((prev) => prev.map((u) => (u.id === id ? { ...u, role } : u)));
  }

  const filtered = users.filter(
    (u) =>
      u.full_name?.toLowerCase().includes(search.toLowerCase()) ||
      u.phone?.includes(search),
  );

  if (loading)
    return (
      <div className="flex justify-center py-20">
        <div className="w-10 h-10 border-4 border-orange-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-white">Users</h1>
        <p className="text-gray-400 mt-1">{users.length} registered users</p>
      </div>

      <div className="relative mb-6">
        <Search
          size={18}
          className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
        />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name or phone..."
          className="w-full bg-gray-900 border border-gray-700 rounded-xl pl-10 pr-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:border-orange-500"
        />
      </div>

      <div className="bg-gray-900 border border-gray-800 rounded-2xl overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="border-b border-gray-800">
              <th className="text-left text-sm font-medium text-gray-400 px-6 py-4">
                Name
              </th>
              <th className="text-left text-sm font-medium text-gray-400 px-6 py-4">
                Phone
              </th>
              <th className="text-left text-sm font-medium text-gray-400 px-6 py-4">
                Role
              </th>
              <th className="text-left text-sm font-medium text-gray-400 px-6 py-4">
                Joined
              </th>
              <th className="text-left text-sm font-medium text-gray-400 px-6 py-4">
                Change Role
              </th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((u) => (
              <tr
                key={u.id}
                className="border-b border-gray-800 last:border-0 hover:bg-gray-800/50"
              >
                <td className="px-6 py-4 text-white font-medium">
                  {u.full_name}
                </td>
                <td className="px-6 py-4 text-gray-400">{u.phone || "-"}</td>
                <td className="px-6 py-4">
                  <span
                    className={`text-xs font-semibold px-3 py-1 rounded-full ${ROLE_COLORS[u.role]}`}
                  >
                    {u.role}
                  </span>
                </td>
                <td className="px-6 py-4 text-gray-400 text-sm">
                  {new Date(u.created_at).toLocaleDateString("en-PK", {
                    dateStyle: "medium",
                  })}
                </td>
                <td className="px-6 py-4">
                  <select
                    aria-label={"Role for " + u.full_name}
                    disabled={u.id === user.id}
                    value={u.role}
                    onChange={(e) => changeRole(u.id, e.target.value)}
                    className="bg-gray-800 border border-gray-700 rounded-lg px-3 py-1.5 text-white text-sm focus:outline-none focus:border-orange-500"
                  >
                    <option value="customer">customer</option>
                    <option value="staff">staff</option>
                    <option value="admin">admin</option>
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
