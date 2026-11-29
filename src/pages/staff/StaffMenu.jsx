import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import toast from "react-hot-toast";
import { Plus, Pencil, X, Check, Trash2 } from "lucide-react";

const CATEGORIES = ["Main Course", "Snacks", "Drinks", "Desserts"];
const empty = {
  name: "",
  description: "",
  price: "",
  category: "Main Course",
  is_available: true,
};

export default function StaffMenu() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(empty);
  const [editId, setEditId] = useState(null);
  const [formError, setFormError] = useState("");
  const [removing, setRemoving] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchItems();
  }, []);

  async function fetchItems() {
    const { data } = await supabase
      .from("menu_items")
      .select("*")
      .is("archived_at", null)
      .order("category");
    setItems(data || []);
    setLoading(false);
  }

  async function handleSave(event) {
    event.preventDefault();
    if (!form.name.trim()) return setFormError("Enter an item name.");
    if (!/^\d{1,8}(\.\d{1,2})?$/.test(form.price) || Number(form.price) <= 0)
      return setFormError("Enter a positive price with up to two decimal places.");
    setFormError("");
    setSaving(true);
    const payload = { ...form, name: form.name.trim(), description: form.description.trim(), price: Number(form.price) };
    const { error } = editId
      ? await supabase.from("menu_items").update(payload).eq("id", editId)
      : await supabase.from("menu_items").insert(payload);
    if (error) {
      setFormError("Could not save the item. Try again.");
      setSaving(false);
      return;
    }
    toast.success(editId ? "Item updated" : "Item added");
    setShowForm(false);
    setForm(empty);
    setEditId(null);
    fetchItems();
    setSaving(false);
  }

  function startEdit(item) {
    setForm({
      name: item.name,
      description: item.description || "",
      price: String(item.price),
      category: item.category,
      is_available: item.is_available,
    });
    setEditId(item.id);
    setShowForm(true);
  }

  async function toggleAvailability(item) {
    const { error } = await supabase
      .from("menu_items")
      .update({ is_available: !item.is_available })
      .eq("id", item.id);
    if (error) return toast.error("Could not change availability.");
    toast.success(
      `${item.name} marked as ${!item.is_available ? "available" : "unavailable"}`,
    );
    fetchItems();
  }

  async function removeItem(item) {
    const { error } = await supabase.from("menu_items")
      .update({ archived_at: new Date().toISOString(), is_available: false }).eq("id", item.id);
    if (error) return toast.error("Could not remove the item.");
    setRemoving(null);
    await fetchItems();
    toast.success("Item removed");
  }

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
          <h1 className="text-3xl font-bold text-white">Menu Management</h1>
          <p className="text-gray-400 mt-1">{items.length} items total</p>
        </div>
        <button
          onClick={() => {
            setShowForm(true);
            setEditId(null);
            setForm(empty);
          }}
          className="flex items-center gap-2 bg-orange-500 hover:bg-orange-600 text-white font-semibold px-5 py-2.5 rounded-xl transition-colors"
        >
          <Plus size={18} /> Add New Item
        </button>
      </div>

      {showForm && (
        <form noValidate onSubmit={handleSave} className="bg-gray-900 border border-gray-700 rounded-2xl p-6 mb-8">
          <h2 className="text-lg font-semibold text-white mb-5">
            {editId ? "Edit Item" : "Add New Item"}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
            <div>
              <label className="text-sm text-gray-300 mb-1 block">Name</label>
              <input
                value={form.name}
                onChange={(e) =>
                  setForm((p) => ({ ...p, name: e.target.value }))
                }
                placeholder="Veggie Roll"
                className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-2.5 text-white placeholder-gray-500 focus:outline-none focus:border-orange-500"
              />
            </div>
            <div>
              <label className="text-sm text-gray-300 mb-1 block">
                Price (Rs.)
              </label>
              <input
                value={form.price}
                onChange={(e) =>
                  setForm((p) => ({ ...p, price: e.target.value }))
                }
                placeholder="150"
                type="number"
                className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-2.5 text-white placeholder-gray-500 focus:outline-none focus:border-orange-500"
              />
            </div>
            <div>
              <label className="text-sm text-gray-300 mb-1 block">
                Category
              </label>
              <select
                value={form.category}
                onChange={(e) =>
                  setForm((p) => ({ ...p, category: e.target.value }))
                }
                className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:border-orange-500"
              >
                {CATEGORIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-sm text-gray-300 mb-1 block">
                Description
              </label>
              <input
                value={form.description}
                onChange={(e) =>
                  setForm((p) => ({ ...p, description: e.target.value }))
                }
                placeholder="Short description"
                className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-2.5 text-white placeholder-gray-500 focus:outline-none focus:border-orange-500"
              />
            </div>
          </div>
          <div className="flex items-center gap-3 mb-5">
            <input
              type="checkbox"
              id="avail"
              checked={form.is_available}
              onChange={(e) =>
                setForm((p) => ({ ...p, is_available: e.target.checked }))
              }
              className="w-4 h-4 accent-orange-500"
            />
            <label htmlFor="avail" className="text-sm text-gray-300">
              Available for ordering
            </label>
          </div>
          {formError && <p role="alert" className="mb-4 text-red-400">{formError}</p>}
          <div className="flex gap-3">
            <button
              type="submit"
              disabled={saving}
              className="flex items-center gap-2 bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white font-semibold px-5 py-2.5 rounded-xl transition-colors"
            >
              <Check size={16} /> {saving ? "Saving..." : "Save Item"}
            </button>
            <button
              type="button"
              onClick={() => {
                setFormError("");
                setShowForm(false);
                setEditId(null);
                setForm(empty);
              }}
              className="flex items-center gap-2 bg-gray-800 hover:bg-gray-700 text-gray-300 font-semibold px-5 py-2.5 rounded-xl transition-colors"
            >
              <X size={16} /> Cancel
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {items.map((item) => (
          <div
            key={item.id}
            className={`bg-gray-900 border rounded-2xl p-5 transition-colors ${item.is_available ? "border-gray-800" : "border-gray-700 opacity-60"}`}
          >
            <div className="flex justify-between items-start mb-2">
              <h3 className="font-semibold text-white">{item.name}</h3>
              <span className="text-xs bg-gray-800 text-gray-400 px-2 py-1 rounded-lg">
                {item.category}
              </span>
            </div>
            <p className="text-gray-400 text-sm mb-3">{item.description}</p>
            <p className="text-orange-500 font-bold text-lg mb-4">
              Rs. {item.price}
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => startEdit(item)}
                className="flex items-center gap-1.5 bg-gray-800 hover:bg-gray-700 text-white text-sm font-medium px-3 py-2 rounded-xl transition-colors"
              >
                <Pencil size={14} /> Edit
              </button>
              <button
                onClick={() => toggleAvailability(item)}
                className={`flex items-center gap-1.5 text-sm font-medium px-3 py-2 rounded-xl transition-colors ${item.is_available ? "bg-red-500/10 text-red-400 hover:bg-red-500/20" : "bg-green-500/10 text-green-400 hover:bg-green-500/20"}`}
              >
                {item.is_available ? "Mark Unavailable" : "Mark Available"}
              </button>
              <button aria-label={"Remove " + item.name} onClick={() => setRemoving(item.id)} className="rounded-xl bg-red-500/10 px-3 py-2 text-red-400"><Trash2 size={16} /></button>
            </div>
            {removing === item.id && <div className="mt-4 text-sm"><p>Remove {item.name} from the menu?</p><button className="mr-4 mt-2 text-red-400" onClick={() => removeItem(item)}>Confirm removal</button><button onClick={() => setRemoving(null)}>Cancel</button></div>}
          </div>
        ))}
      </div>
    </div>
  );
}
