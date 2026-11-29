import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import { useCart } from "../../context/useCart";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { ShoppingCart, Search } from "lucide-react";

const CATEGORIES = ["All", "Main Course", "Snacks", "Drinks", "Desserts"];

export default function Menu({ dashboard = false }) {
  const [items, setItems] = useState([]);
  const [error, setError] = useState("");
  const [category, setCategory] = useState("All");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const { addToCart } = useCart();

  useEffect(() => {
    let active = true;
    async function load() {
    await supabase
      .from("menu_items")
      .select("*")
      .eq("is_available", true)
      .is("archived_at", null)
      .order("category")
      .then(({ data, error }) => {
        if (!active) return;
        setError(error ? "The menu could not be loaded." : "");
        if (!error) setItems(data);
        setLoading(false);
      });
    }
    load();
    const channel = supabase.channel("customer-menu").on("postgres_changes",
      { event: "*", schema: "public", table: "menu_items" }, load)
      .subscribe((status) => { if (status === "SUBSCRIBED") load(); });
    const poll = window.setInterval(load, 15000);
    return () => { active = false; window.clearInterval(poll); supabase.removeChannel(channel); };
  }, []);

  const filtered = items.filter((item) => (category === "All" || item.category === category)
    && item.name.toLowerCase().includes(search.trim().toLowerCase()));

  function handleAdd(item) {
    addToCart(item);
    toast.success(`${item.name} added to cart`);
  }

  if (loading)
    return (
      <div className="flex justify-center py-20">
        <div className="w-10 h-10 border-4 border-orange-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-white mb-2">{dashboard ? "Customer Dashboard" : "Canteen Menu"}</h1>
        {dashboard && <Link to="/menu" className="text-orange-400 underline">Browse menu</Link>}
        {error && <p role="alert" className="text-red-400">{error}</p>}
      </div>

      <div className="flex flex-col sm:flex-row gap-4 mb-8">
        <div className="relative flex-1">
          <Search
            size={18}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
          />
          <input
            aria-label="Search menu by name"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search menu..."
            className="w-full bg-gray-900 border border-gray-700 rounded-xl pl-10 pr-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:border-orange-500"
          />
        </div>
        <div className="flex gap-2 flex-wrap">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              aria-pressed={category === c}
              onClick={() => setCategory(c)}
              className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors ${category === c ? "bg-orange-500 text-white" : "bg-gray-900 text-gray-400 hover:text-white border border-gray-700"}`}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="text-center py-16 text-gray-500">
          <p className="text-lg">No items found matching your search.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="bg-gray-900 border border-gray-800 rounded-2xl p-6 flex flex-col justify-between hover:border-gray-600 transition-colors"
            >
              <div>
                <div className="flex items-start justify-between mb-2">
                  <h3 className="font-semibold text-white text-lg">
                    {item.name}
                  </h3>
                  <span className="text-xs bg-gray-800 text-gray-400 px-2 py-1 rounded-lg ml-2 shrink-0">
                    {item.category}
                  </span>
                </div>
                <p className="text-gray-400 mb-3">{item.description || "Description unavailable"}</p>
                <p className="text-green-400 text-sm mb-4">Available</p>
              </div>
              <div className="flex items-center justify-between mt-auto">
                <span className="text-orange-500 font-bold text-xl">
                  Rs. {item.price}
                </span>
                <button
                  onClick={() => handleAdd(item)}
                  className="flex items-center gap-2 bg-orange-500 hover:bg-orange-600 text-white text-sm font-semibold px-4 py-2 rounded-xl transition-colors"
                >
                  <ShoppingCart size={16} /> Add
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
