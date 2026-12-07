import React, { useEffect, useState } from "react";
import { X, AlertCircle } from "lucide-react";

const INITIAL_FORM = {
  movie_name: "",
  booking_url: "",
  city: "",
  theatre: "",
  notification_preference: "telegram",
  watch_after_date: "",
  check_immediately: true,
};

function isValidUrlInput(raw) {
  const val = raw.trim();
  if (!val) return "Booking URL is required.";
  if (val.startsWith("mock://")) {
    return val.length > 7 ? null : "Mock URL must include a scenario, e.g. mock://closed";
  }
  try {
    const parsed = new URL(val);
    if (!["http:", "https:"].includes(parsed.protocol)) {
      return "URL must start with https:// (or mock:// for local testing).";
    }
    const host = parsed.hostname.toLowerCase();
    const isAllowed =
      host === "bookmyshow.com" ||
      host.endsWith(".bookmyshow.com") ||
      host === "district.in" ||
      host.endsWith(".district.in");
    if (!isAllowed) {
      return "Only BookMyShow (bookmyshow.com) and District (district.in) URLs are allowed.";
    }
    if (!parsed.pathname || parsed.pathname === "/") {
      return "Please enter a specific movie, cinema, or booking page URL.";
    }
    return null;
  } catch {
    return "Please enter a valid URL.";
  }
}

export default function MovieFormModal({
  open,
  initialMovie,
  onClose,
  onSubmit,
  submitting,
}) {
  const [form, setForm] = useState(INITIAL_FORM);
  const [error, setError] = useState("");

  useEffect(() => {
    if (initialMovie) {
      setForm({
        movie_name: initialMovie.movie_name || "",
        booking_url: initialMovie.booking_url || "",
        city: initialMovie.city || "",
        theatre: initialMovie.theatre || "",
        notification_preference: initialMovie.notification_preference || "telegram",
        watch_after_date: initialMovie.watch_after_date || "",
        check_immediately: false,
      });
    } else {
      setForm(INITIAL_FORM);
    }
    setError("");
  }, [initialMovie, open]);

  if (!open) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!form.movie_name.trim()) {
      setError("Movie name is required.");
      return;
    }
    if (!form.city.trim()) {
      setError("City is required.");
      return;
    }
    const urlErr = isValidUrlInput(form.booking_url);
    if (urlErr) {
      setError(urlErr);
      return;
    }

    try {
      await onSubmit({
        ...form,
        movie_name: form.movie_name.trim(),
        booking_url: form.booking_url.trim(),
        city: form.city.trim(),
        theatre: form.theatre.trim(),
      });
    } catch (err) {
      setError(err.message || "Failed to save movie.");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
      <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            {initialMovie ? "Edit Monitored Movie" : "Add Movie to Monitor"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-sm">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
              Movie Name *
            </label>
            <input
              type="text"
              value={form.movie_name}
              onChange={(e) => setForm({ ...form, movie_name: e.target.value })}
              placeholder="e.g. Pushpa 2: The Rule"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
              BookMyShow / District URL *
            </label>
            <input
              type="text"
              value={form.booking_url}
              onChange={(e) => setForm({ ...form, booking_url: e.target.value })}
              placeholder="https://in.bookmyshow.com/... or https://www.district.in/movies/..."
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            {!initialMovie && (
              <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <span>Test fixtures:</span>
                {["mock://closed", "mock://open", "mock://dec8-only", "mock://blocked"].map(
                  (sample) => (
                    <button
                      key={sample}
                      type="button"
                      onClick={() => setForm({ ...form, booking_url: sample })}
                      className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-indigo-100 dark:hover:bg-indigo-950 text-slate-700 dark:text-slate-300 transition-colors"
                    >
                      {sample}
                    </button>
                  )
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                City *
              </label>
              <input
                type="text"
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                placeholder="e.g. Chennai"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                Preferred Theatre (Optional)
              </label>
              <input
                type="text"
                value={form.theatre}
                onChange={(e) => setForm({ ...form, theatre: e.target.value })}
                placeholder="e.g. Sathyam Cinemas"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                Notification Preference
              </label>
              <select
                value={form.notification_preference}
                onChange={(e) =>
                  setForm({ ...form, notification_preference: e.target.value })
                }
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="telegram">Telegram Only</option>
                <option value="email">Email Only</option>
                <option value="both">Telegram + Email</option>
                <option value="none">Dashboard Only (No Alerts)</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                Alert Only For Dates After (Optional)
              </label>
              <input
                type="date"
                value={form.watch_after_date}
                onChange={(e) =>
                  setForm({ ...form, watch_after_date: e.target.value })
                }
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          {!initialMovie && (
            <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={form.check_immediately}
                onChange={(e) =>
                  setForm({ ...form, check_immediately: e.target.checked })
                }
                className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              Run an immediate availability check upon saving
            </label>
          )}

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-xl text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white shadow-sm"
            >
              {submitting
                ? "Saving..."
                : initialMovie
                ? "Save Changes"
                : "Add Movie"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
