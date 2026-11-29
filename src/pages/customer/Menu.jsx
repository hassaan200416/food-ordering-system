import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import { useCart } from "../../context/CartContext";
import toast from "react-hot-toast";
import { ShoppingCart, Search } from "lucide-react";

const CATEGORIES = ["All", "Main Course", "Snacks", "Drinks", "Desserts"];

export default function Menu() {
  const [items, setItems] = useState([]);
  const [filtered, setFiltered] = useState([]);
  const [category, setCategory] = useState("All");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const { addToCart } = useCart();

  useEffect(() => {
    supabase
      .from("menu_items")
      .select("*")
      .eq("is_available", true)
      .order("category")
      .then(({ data }) => {
        setItems(data || []);
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    let res = items;
    if (category !== "All") res = res.filter((i) => i.category === category);
    if (search.trim())
      res = res.filter((i) =>
        i.name.toLowerCase().includes(search.toLowerCase()),
      );
    setFiltered(res);
  }, [items, category, search]);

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
        <h1 className="text-3xl font-bold text-white mb-2">Our Menu</h1>
        <p className="text-gray-400">Fresh food made with care</p>
      </div>

      <div className="flex flex-col sm:flex-row gap-4 mb-8">
        <div className="relative flex-1">
          <Search
            size={18}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
          />
          <input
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
                <p className="text-gray-400 text-sm mb-4">{item.description}</p>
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
