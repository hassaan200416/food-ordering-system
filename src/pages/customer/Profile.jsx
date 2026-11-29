import { useState } from "react";
import { useAuth } from "../../context/useAuth";
import { supabase } from "../../lib/supabase";

export default function Profile() {
  const { user, profile, refreshProfile } = useAuth();
  const [name, setName] = useState(profile.full_name);
  const [phone, setPhone] = useState(profile.phone || "");
  const [result, setResult] = useState(null);
  const [saving, setSaving] = useState(false);

  async function save(event) {
    event.preventDefault();
    if (!name.trim() || !/^\+?[0-9][0-9 ()-]{6,19}$/.test(phone.trim())) {
      setResult({ error: true, text: "Enter your full name and a valid phone number." });
      return;
    }
    setSaving(true);
    const { error } = await supabase.from("profiles")
      .update({ full_name: name.trim(), phone: phone.trim() }).eq("id", user.id);
    setSaving(false);
    setResult(error ? { error: true, text: "Could not save your profile. Try again." } : { text: "Profile saved." });
    if (!error) refreshProfile();
  }

  const input = "mt-2 w-full rounded-xl border border-gray-700 bg-gray-800 p-3";
  return (
    <section className="max-w-lg">
      <h1 className="text-3xl font-bold mb-5">Your profile</h1>
      <form onSubmit={save} className="space-y-4 rounded-2xl border border-gray-800 bg-gray-900 p-6">
        <label className="block">Full name<input className={input} autoComplete="name" maxLength={100} value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label className="block">Phone number<input className={input} type="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} /></label>
        <label className="block">Email<input className={input} value={user.email || ""} readOnly /></label>
        {result && <p role={result.error ? "alert" : "status"} className={result.error ? "text-red-400" : "text-green-400"}>{result.text}</p>}
        <button disabled={saving} className="rounded-xl bg-orange-600 px-5 py-3 font-semibold">{saving ? "Saving…" : "Save profile"}</button>
      </form>
    </section>
  );
}
