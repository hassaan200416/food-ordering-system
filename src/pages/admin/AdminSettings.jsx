import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";

const control = "mt-2 block w-full rounded-xl border border-gray-700 bg-gray-800 p-3 text-white";

export default function AdminSettings() {
  const [settings, setSettings] = useState(null);
  const [message, setMessage] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    supabase.from("canteen_settings").select("*").eq("id", true).single().then(({ data, error }) => {
      if (error) setMessage({ error: true, text: "Could not load canteen settings." });
      if (data) setSettings({
        opens_at: data.opens_at.slice(0, 5), closes_at: data.closes_at.slice(0, 5),
        estimated_minutes: data.estimated_minutes,
      });
    });
  }, []);

  async function save(event) {
    event.preventDefault();
    const minutes = Number(settings.estimated_minutes);
    if (!settings.opens_at || !settings.closes_at || settings.opens_at >= settings.closes_at ||
        !Number.isInteger(minutes) || minutes < 1 || minutes > 180) {
      setMessage({ error: true, text: "Set a closing time after opening and a preparation estimate of 1 to 180 minutes." });
      return;
    }
    setSaving(true);
    const { error } = await supabase.from("canteen_settings")
      .update({ ...settings, estimated_minutes: minutes }).eq("id", true).select("id").single();
    setSaving(false);
    setMessage(error ? { error: true, text: "Could not save settings." } : { text: "Settings saved." });
  }

  return (
    <section className="max-w-lg">
      <h1 className="text-3xl font-bold mb-2">Canteen settings</h1>
      <p className="mb-6 text-gray-300">Ordering hours use Pakistan time.</p>
      {message && <p role={message.error ? "alert" : "status"} className={message.error ? "text-red-400 mb-4" : "text-green-400 mb-4"}>{message.text}</p>}
      {settings ? (
        <form noValidate onSubmit={save} className="space-y-4 rounded-2xl border border-gray-800 bg-gray-900 p-6">
          <label className="block">Opens at<input className={control} type="time" value={settings.opens_at} onChange={(e) => setSettings({ ...settings, opens_at: e.target.value })} /></label>
          <label className="block">Closes at<input className={control} type="time" value={settings.closes_at} onChange={(e) => setSettings({ ...settings, closes_at: e.target.value })} /></label>
          <label className="block">Estimated preparation time in minutes<input className={control} type="number" min="1" max="180" value={settings.estimated_minutes} onChange={(e) => setSettings({ ...settings, estimated_minutes: e.target.value })} /></label>
          <button disabled={saving} className="rounded-xl bg-orange-600 px-5 py-3 font-semibold">{saving ? "Saving…" : "Save settings"}</button>
        </form>
      ) : !message && <p role="status">Loading settings…</p>}
    </section>
  );
}
