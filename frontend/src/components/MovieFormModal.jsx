import React, { useEffect, useRef, useState } from "react";
import { X, AlertCircle, Sparkles, Loader2 } from "lucide-react";
import { api } from "../api/client";
import StatusBadge from "./StatusBadge";

const INITIAL_FORM = {
  booking_url: "",
  movie_name: "",
  city: "",
  theatre: "",
  notification_preference: "email",
  watch_after_date: "",
  check_interval_minutes: "",
  check_interval_seconds: "",
  notify_new_shows: false,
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
        notification_preference: initialMovie.notification_preference || defaultPreference,
        watch_after_date: initialMovie.watch_after_date || "",
        check_interval_minutes: initialMovie.check_interval_minutes
          ? String(initialMovie.check_interval_minutes)
          : "",
        check_interval_seconds: initialMovie.check_interval_seconds
          ? String(initialMovie.check_interval_seconds)
          : "",
        notify_new_shows: Boolean(initialMovie.notify_new_shows),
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
        check_interval_minutes: form.check_interval_minutes
          ? Number(form.check_interval_minutes)
          : null,
        check_interval_seconds: form.check_interval_seconds
          ? Number(form.check_interval_seconds)
          : null,
        notify_new_shows: Boolean(form.notify_new_shows),
      });
    } catch (err) {
      setError(err.message || "Failed to save movie.");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65">
      <div className="w-full max-w-lg gold-panel-strong rounded-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-amber-400/35 bg-[#0c0802]/75">
          <h2 className="text-lg font-bold text-amber-300 gold-text-glow">
            {initialMovie ? "Edit Monitored Listing" : "Add Booking URL to Monitor"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-amber-300 hover:bg-amber-400/15"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-rose-950/80 border border-rose-500/45 text-rose-200 text-sm">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-sm font-medium text-amber-100">
                BookMyShow or District URL *
              </label>
              <button
                type="button"
                onClick={() => runAutoDetect(form.booking_url, true)}
                disabled={detecting || Boolean(isValidUrlInput(form.booking_url))}
                className="inline-flex items-center gap-1 text-xs font-semibold text-amber-300 hover:underline disabled:opacity-40"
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
              className="w-full px-3.5 py-2 rounded-xl border border-amber-400/40 bg-[#080602]/75 text-amber-50 placeholder-amber-200/45 text-sm focus:outline-none focus:ring-2 focus:ring-amber-300"
            />
            {!initialMovie && (
              <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-amber-200/65">
                <span>Test fixtures:</span>
                {["mock://closed", "mock://open", "mock://dec8-only", "mock://blocked"].map(
                  (sample) => (
                    <button
                      key={sample}
                      type="button"
                      onClick={() => setForm({ ...form, booking_url: sample })}
                      className="px-2 py-0.5 rounded-md bg-amber-950/80 border border-amber-400/35 hover:bg-amber-400/20 text-amber-300 transition-colors"
                    >
                      {sample}
                    </button>
                  )
                )}
              </div>
            )}
          </div>

          {preview && (
            <div className="p-3 rounded-xl bg-amber-950/60 border border-amber-400/40 space-y-1.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-amber-300">
                  Detected from {preview.platform}
                </span>
                <StatusBadge status={preview.current_status} />
              </div>
              {preview.detected_dates?.length > 0 && (
                <p className="text-amber-100">
                  Open dates: {preview.detected_dates.join(", ")}
                </p>
              )}
              {preview.detected_showtimes?.length > 0 && (
                <div className="text-amber-200/90 space-y-1">
                  {preview.detected_showtimes.map((entry, idx) => (
                    <p key={idx} className="leading-snug">
                      {entry}
                    </p>
                  ))}
                </div>
              )}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-amber-100 mb-1">
              Movie / Cinema Name <span className="text-xs text-amber-200/60">(auto-filled)</span>
            </label>
            <input
              type="text"
              value={form.movie_name}
              onChange={(e) => setForm({ ...form, movie_name: e.target.value })}
              placeholder="Auto-detected when you paste a link"
              className="w-full px-3.5 py-2 rounded-xl border border-amber-400/40 bg-[#080602]/75 text-amber-50 placeholder-amber-200/45 text-sm focus:outline-none focus:ring-2 focus:ring-amber-300"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-amber-100 mb-1">
                City <span className="text-xs text-amber-200/60">(auto-filled)</span>
              </label>
              <input
                type="text"
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                placeholder="Auto-detected"
                className="w-full px-3.5 py-2 rounded-xl border border-amber-400/40 bg-[#080602]/75 text-amber-50 placeholder-amber-200/45 text-sm focus:outline-none focus:ring-2 focus:ring-amber-300"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-amber-100 mb-1">
                Preferred Theatre (Optional)
              </label>
              <input
                type="text"
                value={form.theatre}
                onChange={(e) => setForm({ ...form, theatre: e.target.value })}
                placeholder="Auto-detected for cinemas"
                className="w-full px-3.5 py-2 rounded-xl border border-amber-400/40 bg-[#080602]/75 text-amber-50 placeholder-amber-200/45 text-sm focus:outline-none focus:ring-2 focus:ring-amber-300"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-amber-100 mb-1">
                Notification Preference
              </label>
              <select
                value={form.notification_preference}
                onChange={(e) =>
                  setForm({ ...form, notification_preference: e.target.value })
                }
                className="w-full px-3.5 py-2 rounded-xl border border-amber-400/40 bg-[#080602]/90 text-amber-100 text-sm focus:outline-none focus:ring-2 focus:ring-amber-300"
              >
                <option value="email">Email Only</option>
                <option value="telegram">Telegram Only</option>
                <option value="both">Telegram + Email</option>
                <option value="none">Dashboard Only (No Alerts)</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-amber-100 mb-1">
                Alert Only For Dates After (Optional)
              </label>
              <input
                type="date"
                value={form.watch_after_date}
                onChange={(e) =>
                  setForm({ ...form, watch_after_date: e.target.value })
                }
                className="w-full px-3.5 py-2 rounded-xl border border-amber-400/40 bg-[#080602]/75 text-amber-50 text-sm focus:outline-none focus:ring-2 focus:ring-amber-300"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-amber-100 mb-1">
                Custom Interval (Seconds)
              </label>
              <input
                type="number"
                min={10}
                max={86400}
                value={form.check_interval_seconds}
                onChange={(e) =>
                  setForm({ ...form, check_interval_seconds: e.target.value })
                }
                placeholder="e.g. 20 (optional)"
                className="w-full px-3.5 py-2 rounded-xl border border-amber-400/40 bg-[#080602]/75 text-amber-50 placeholder-amber-200/45 text-sm focus:outline-none focus:ring-2 focus:ring-amber-300"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-amber-100 mb-1">
                Custom Interval (Minutes)
              </label>
              <input
                type="number"
                min={1}
                max={1440}
                value={form.check_interval_minutes}
                onChange={(e) =>
                  setForm({ ...form, check_interval_minutes: e.target.value })
                }
                placeholder="Blank = global interval"
                className="w-full px-3.5 py-2 rounded-xl border border-amber-400/40 bg-[#080602]/75 text-amber-50 placeholder-amber-200/45 text-sm focus:outline-none focus:ring-2 focus:ring-amber-300"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm text-amber-100 cursor-pointer">
            <input
              type="checkbox"
              checked={form.notify_new_shows}
              onChange={(e) =>
                setForm({ ...form, notify_new_shows: e.target.checked })
              }
              className="rounded border-amber-400/55 bg-[#080602] text-amber-400 focus:ring-amber-300"
            />
            Notify whenever any new show or showtime opens
          </label>

          {!initialMovie && (
            <label className="flex items-center gap-2 text-sm text-amber-100 cursor-pointer">
              <input
                type="checkbox"
                checked={form.check_immediately}
                onChange={(e) =>
                  setForm({ ...form, check_immediately: e.target.checked })
                }
                className="rounded border-amber-400/55 bg-[#080602] text-amber-400 focus:ring-amber-300"
              />
              Run an immediate availability check upon saving
            </label>
          )}

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-amber-400/20">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-sm font-medium text-amber-200 hover:bg-amber-400/15"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || detecting}
              className="px-4 py-2 rounded-xl text-sm font-bold gold-btn-primary disabled:opacity-60"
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
