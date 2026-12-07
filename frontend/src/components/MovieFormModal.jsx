import React, { useEffect, useRef, useState } from "react";
import { X, AlertCircle, Sparkles, Loader2 } from "lucide-react";
import { api } from "../api/client";
import StatusBadge from "./StatusBadge";

const INITIAL_FORM = {
  booking_url: "",
  movie_name: "",
  city: "",
  theatre: "",
  target_movie: "",
  target_date: "",
  notification_preference: "email",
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
  defaultPreference = "email",
  onClose,
  onSubmit,
  submitting,
}) {
  const [form, setForm] = useState(INITIAL_FORM);
  const [error, setError] = useState("");
  const [detecting, setDetecting] = useState(false);
  const [preview, setPreview] = useState(null);
  const lastInspectedUrl = useRef("");

  useEffect(() => {
    if (initialMovie) {
      setForm({
        booking_url: initialMovie.booking_url || "",
        movie_name: initialMovie.movie_name || "",
        city: initialMovie.city || "",
        theatre: initialMovie.theatre || "",
        target_movie: initialMovie.target_movie || "",
        target_date: initialMovie.target_date || "",
        notification_preference: initialMovie.notification_preference || defaultPreference,
        watch_after_date: initialMovie.watch_after_date || "",
        check_immediately: false,
      });
      lastInspectedUrl.current = initialMovie.booking_url || "";
    } else {
      setForm({ ...INITIAL_FORM, notification_preference: defaultPreference });
      lastInspectedUrl.current = "";
    }
    setPreview(null);
    setError("");
  }, [initialMovie, open, defaultPreference]);

  const runAutoDetect = async (urlToInspect, force = false) => {
    const trimmed = urlToInspect.trim();
    if (!trimmed || isValidUrlInput(trimmed)) return;
    if (!force && lastInspectedUrl.current === trimmed) return;

    lastInspectedUrl.current = trimmed;
    setDetecting(true);
    setError("");
    try {
      const res = await api.inspectUrl(trimmed);
      const meta = res.metadata;
      setPreview(meta);
      setForm((prev) => ({
        ...prev,
        booking_url: meta.booking_url || prev.booking_url,
        movie_name: meta.movie_name || prev.movie_name,
        city: meta.city || prev.city,
        theatre: meta.theatre || prev.theatre,
      }));
    } catch (err) {
      setPreview(null);
      if (force) setError(err.message || "Could not inspect URL.");
    } finally {
      setDetecting(false);
    }
  };

  useEffect(() => {
    if (!open || initialMovie) return undefined;
    const trimmed = form.booking_url.trim();
    if (!trimmed || isValidUrlInput(trimmed)) return undefined;

    const timer = setTimeout(() => {
      runAutoDetect(trimmed);
    }, 450);
    return () => clearTimeout(timer);
  }, [form.booking_url, open, initialMovie]);

  if (!open) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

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
        target_movie: form.target_movie.trim(),
        target_date: form.target_date.trim(),
      });
    } catch (err) {
      setError(err.message || "Failed to save movie.");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-purple-950/65 backdrop-blur-md">
      <div className="w-full max-w-lg max-h-[92vh] overflow-y-auto bg-white/95 dark:bg-[#1f1244]/95 backdrop-blur-xl border border-purple-300/70 dark:border-purple-500/40 rounded-3xl shadow-2xl">
        <div className="h-1.5 w-full bg-gradient-to-r from-cyan-400 via-violet-500 via-fuchsia-500 to-orange-500" />
        <div className="flex items-center justify-between px-6 py-4 border-b border-purple-200/70 dark:border-purple-500/30">
          <h2 className="text-lg font-extrabold bg-gradient-to-r from-violet-600 via-fuchsia-600 to-orange-500 bg-clip-text text-transparent">
            {initialMovie ? "Edit Monitored Listing" : "Add Booking URL to Monitor"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-purple-600 dark:text-purple-200 hover:bg-purple-100 dark:hover:bg-purple-900/50"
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
            <div className="flex items-center justify-between mb-1">
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                BookMyShow or District URL *
              </label>
              <button
                type="button"
                onClick={() => runAutoDetect(form.booking_url, true)}
                disabled={detecting || Boolean(isValidUrlInput(form.booking_url))}
                className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline disabled:opacity-40"
              >
                {detecting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                {detecting ? "Detecting details..." : "Auto-detect details"}
              </button>
            </div>
            <input
              type="text"
              value={form.booking_url}
              onChange={(e) => setForm({ ...form, booking_url: e.target.value })}
              placeholder="Paste any BookMyShow or District.in link — fields auto-fill!"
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

          {preview && (
            <div className="p-3 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-900 space-y-1.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-indigo-900 dark:text-indigo-200">
                  Detected from {preview.platform}
                </span>
                <StatusBadge status={preview.current_status} />
              </div>
              {preview.detected_dates?.length > 0 && (
                <p className="text-slate-700 dark:text-slate-300">
                  Open dates: {preview.detected_dates.join(", ")}
                </p>
              )}
              {preview.detected_showtimes?.length > 0 && (
                <p className="text-slate-500 dark:text-slate-400 truncate">
                  Showtimes: {preview.detected_showtimes.slice(0, 5).join(", ")}
                </p>
              )}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
              Movie / Cinema Name <span className="text-xs text-slate-400">(auto-filled)</span>
            </label>
            <input
              type="text"
              value={form.movie_name}
              onChange={(e) => setForm({ ...form, movie_name: e.target.value })}
              placeholder="Auto-detected when you paste a link"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                City <span className="text-xs text-slate-400">(auto-filled)</span>
              </label>
              <input
                type="text"
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                placeholder="Auto-detected"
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
                placeholder="e.g. PVR Cinemas, Chennai"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Specific Movie & Date Filter (Optional)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Target Movie Title
                </label>
                <input
                  type="text"
                  value={form.target_movie}
                  onChange={(e) => setForm({ ...form, target_movie: e.target.value })}
                  placeholder="e.g. Avatar (alerts only for this movie)"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Target Booking Date
                </label>
                <input
                  type="date"
                  value={form.target_date}
                  onChange={(e) => setForm({ ...form, target_date: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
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
                <option value="email">Email Only</option>
                <option value="telegram">Telegram Only</option>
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
              disabled={submitting || detecting}
              className="px-5 py-2.5 rounded-2xl text-sm font-bold bg-gradient-to-r from-violet-600 via-fuchsia-600 to-orange-500 hover:brightness-110 disabled:opacity-60 text-white shadow-lg shadow-fuchsia-500/25 transition-all"
            >
              {submitting
                ? "Saving..."
                : initialMovie
                ? "Save Changes"
                : "Start Monitoring"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
