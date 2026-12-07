import React from "react";
import {
  Play,
  Pause,
  RefreshCw,
  Pencil,
  Trash2,
  ExternalLink,
  AlertTriangle,
  MapPin,
  Clock,
  Calendar,
} from "lucide-react";
import StatusBadge from "./StatusBadge";
import { formatTimestamp } from "../api/client";

const CARD_THEMES = [
  {
    border: "border-violet-300/70 dark:border-violet-500/40",
    bar: "from-violet-500 via-purple-500 to-fuchsia-500",
    tint: "from-violet-500/10 via-purple-500/5 to-fuchsia-500/15",
  },
  {
    border: "border-cyan-300/70 dark:border-cyan-500/40",
    bar: "from-cyan-400 via-blue-500 to-indigo-500",
    tint: "from-cyan-400/10 via-blue-500/5 to-indigo-500/15",
  },
  {
    border: "border-emerald-300/70 dark:border-emerald-500/40",
    bar: "from-emerald-400 via-green-500 to-teal-500",
    tint: "from-emerald-400/10 via-green-500/5 to-teal-500/15",
  },
  {
    border: "border-amber-300/70 dark:border-amber-500/40",
    bar: "from-yellow-400 via-amber-500 to-orange-500",
    tint: "from-yellow-400/15 via-amber-500/5 to-orange-500/15",
  },
];

const DATE_PILL_COLORS = [
  "bg-gradient-to-r from-emerald-500/20 to-teal-500/20 text-emerald-800 dark:text-emerald-200 border-emerald-400/50",
  "bg-gradient-to-r from-blue-500/20 to-cyan-500/20 text-blue-800 dark:text-cyan-200 border-blue-400/50",
  "bg-gradient-to-r from-purple-500/20 to-violet-500/20 text-purple-800 dark:text-purple-200 border-purple-400/50",
  "bg-gradient-to-r from-amber-400/25 to-orange-500/20 text-amber-900 dark:text-amber-200 border-amber-400/50",
];

export default function MovieTable({
  movies,
  viewMode = "cards",
  checkingId,
  onCheckNow,
  onToggleMonitoring,
  onEdit,
  onDelete,
}) {
  if (!movies.length) {
    return (
      <div className="glass-panel rounded-3xl p-12 text-center animate-fadeSlideUp">
        <p className="text-lg font-bold bg-gradient-to-r from-violet-600 via-fuchsia-600 to-orange-500 bg-clip-text text-transparent">
          No movies or theatres match your current filter
        </p>
        <p className="mt-2 text-sm text-indigo-900/75 dark:text-purple-200/80">
          Paste any BookMyShow or District.in link above, or try{" "}
          <code className="px-2 py-0.5 rounded-lg bg-purple-100 dark:bg-purple-900/60 text-purple-800 dark:text-purple-200 font-semibold">
            mock://closed
          </code>{" "}
          to test.
        </p>
      </div>
    );
  }

  if (viewMode === "cards") {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {movies.map((movie, idx) => {
          const isChecking = checkingId === movie.id;
          const theme = CARD_THEMES[idx % CARD_THEMES.length];
          return (
            <div
              key={movie.id}
              style={{ animationDelay: `${Math.min(idx, 12) * 35}ms` }}
              className={`animate-fadeSlideUp relative overflow-hidden rounded-2xl bg-gradient-to-br ${theme.tint} bg-white/85 dark:bg-[#221449]/85 backdrop-blur-xl border ${theme.border} p-5 shadow-md hover:-translate-y-1 hover:shadow-xl transition-all duration-300 flex flex-col justify-between gap-4`}
            >
              <div className={`absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r ${theme.bar}`} />

              <div className="space-y-3 pt-1">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-bold text-base text-indigo-950 dark:text-white leading-snug">
                        {movie.movie_name}
                      </h3>
                      {!movie.is_monitoring && (
                        <span className="px-2 py-0.5 text-[11px] font-bold rounded-full bg-gradient-to-r from-amber-400/25 to-orange-400/25 text-amber-800 dark:text-amber-200 border border-amber-400/50">
                          Paused
                        </span>
                      )}
                    </div>
                    <p className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-purple-800/80 dark:text-purple-200/80">
                      <MapPin className="w-3.5 h-3.5 text-orange-500 shrink-0" />
                      {movie.city}
                      {movie.theatre && movie.theatre !== movie.movie_name
                        ? ` · ${movie.theatre}`
                        : ""}
                    </p>
                  </div>
                  <StatusBadge status={movie.current_status} />
                </div>

                <a
                  href={movie.booking_url.startsWith("http") ? movie.booking_url : undefined}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-cyan-300 hover:underline truncate max-w-full"
                >
                  <span className="truncate">{movie.booking_url}</span>
                  {movie.booking_url.startsWith("http") && (
                    <ExternalLink className="w-3 h-3 shrink-0" />
                  )}
                </a>

                {(movie.target_movie || movie.target_date || movie.watch_after_date) && (
                  <div className="flex flex-wrap gap-1.5">
                    {movie.target_movie && (
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-gradient-to-r from-violet-500 to-purple-600 text-white shadow-sm">
                        Movie: {movie.target_movie}
                      </span>
                    )}
                    {movie.target_date && (
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-gradient-to-r from-amber-400 to-orange-500 text-indigo-950 shadow-sm">
                        Target Date: {movie.target_date}
                      </span>
                    )}
                    {movie.watch_after_date && (
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-gradient-to-r from-blue-500 to-cyan-500 text-white shadow-sm">
                        After: {movie.watch_after_date}
                      </span>
                    )}
                  </div>
                )}

                {movie.detected_dates?.length > 0 && (
                  <div className="space-y-1">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-purple-900/65 dark:text-purple-200/70 flex items-center gap-1">
                      <Calendar className="w-3 h-3 text-emerald-500" />
                      Open Dates ({movie.detected_dates.length})
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {movie.detected_dates.map((d, dIdx) => (
                        <span
                          key={d}
                          className={`px-2 py-0.5 rounded-lg text-xs font-semibold border ${
                            DATE_PILL_COLORS[dIdx % DATE_PILL_COLORS.length]
                          }`}
                        >
                          {d}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {movie.detected_showtimes?.length > 0 && (
                  <p className="text-xs font-medium text-indigo-900/80 dark:text-purple-200/80 truncate">
                    Showtimes: {movie.detected_showtimes.slice(0, 4).join(", ")}
                    {movie.detected_showtimes.length > 4 ? "…" : ""}
                  </p>
                )}

                {movie.last_error && (
                  <p className="flex items-start gap-1.5 text-xs font-medium text-orange-700 dark:text-amber-300 bg-amber-400/15 px-2.5 py-1.5 rounded-xl border border-amber-400/40">
                    <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                    <span className="line-clamp-2">{movie.last_error}</span>
                  </p>
                )}
              </div>

              <div className="pt-3 border-t border-purple-200/60 dark:border-purple-500/25 flex items-center justify-between gap-2">
                <div className="text-[11px] font-medium text-purple-900/70 dark:text-purple-200/75 flex items-center gap-1 truncate">
                  <Clock className="w-3 h-3 text-violet-500 shrink-0" />
                  <span className="truncate">{formatTimestamp(movie.last_checked)}</span>
                </div>

                <div className="inline-flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onCheckNow(movie.id)}
                    disabled={isChecking}
                    title="Check availability now"
                    className="p-2 rounded-xl bg-blue-500/15 text-blue-700 dark:text-cyan-300 hover:bg-blue-500 hover:text-white disabled:opacity-50 transition-colors"
                  >
                    <RefreshCw className={`w-4 h-4 ${isChecking ? "animate-spin" : ""}`} />
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggleMonitoring(movie)}
                    title={movie.is_monitoring ? "Pause monitoring" : "Resume monitoring"}
                    className={`p-2 rounded-xl transition-colors ${
                      movie.is_monitoring
                        ? "bg-amber-400/20 text-amber-700 dark:text-amber-300 hover:bg-amber-500 hover:text-white"
                        : "bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500 hover:text-white"
                    }`}
                  >
                    {movie.is_monitoring ? (
                      <Pause className="w-4 h-4" />
                    ) : (
                      <Play className="w-4 h-4" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => onEdit(movie)}
                    title="Edit"
                    className="p-2 rounded-xl bg-violet-500/15 text-violet-700 dark:text-violet-300 hover:bg-violet-600 hover:text-white transition-colors"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onDelete(movie)}
                    title="Delete"
                    className="p-2 rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-300 hover:bg-gradient-to-r hover:from-rose-500 hover:to-orange-500 hover:text-white transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div className="glass-panel rounded-3xl overflow-hidden animate-fadeSlideUp">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-purple-200/70 dark:border-purple-500/30 bg-gradient-to-r from-violet-500/15 via-blue-500/15 via-emerald-500/15 to-amber-500/15 text-xs font-extrabold uppercase tracking-wider text-purple-900 dark:text-purple-100">
              <th className="px-5 py-4">Movie / Theatre & URL</th>
              <th className="px-4 py-4">City / Theatre</th>
              <th className="px-4 py-4">Booking Status</th>
              <th className="px-4 py-4">Detected Slots</th>
              <th className="px-4 py-4">Last Checked</th>
              <th className="px-5 py-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-purple-200/50 dark:divide-purple-500/20 text-sm">
            {movies.map((movie) => {
              const isChecking = checkingId === movie.id;
              return (
                <tr
                  key={movie.id}
                  className="hover:bg-gradient-to-r hover:from-violet-500/10 hover:via-cyan-500/5 hover:to-amber-500/10 transition-colors"
                >
                  <td className="px-5 py-4 max-w-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-indigo-950 dark:text-white truncate">
                        {movie.movie_name}
                      </span>
                      {!movie.is_monitoring && (
                        <span className="px-2 py-0.5 text-[11px] font-bold rounded-full bg-amber-400/25 text-amber-800 dark:text-amber-200">
                          Paused
                        </span>
                      )}
                    </div>
                    <a
                      href={movie.booking_url.startsWith("http") ? movie.booking_url : undefined}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-cyan-300 hover:underline truncate max-w-full"
                    >
                      <span className="truncate">{movie.booking_url}</span>
                      {movie.booking_url.startsWith("http") && (
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      )}
                    </a>
                    {movie.last_error && (
                      <p className="mt-1 flex items-center gap-1 text-xs text-orange-600 dark:text-amber-300">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{movie.last_error}</span>
                      </p>
                    )}
                  </td>

                  <td className="px-4 py-4">
                    <p className="font-semibold text-indigo-950 dark:text-purple-100">
                      {movie.city}
                    </p>
                    <p className="text-xs text-purple-800/75 dark:text-purple-200/75">
                      {movie.theatre || "Any theatre"}
                    </p>
                  </td>

                  <td className="px-4 py-4">
                    <StatusBadge status={movie.current_status} />
                    {movie.previous_status && (
                      <p className="mt-1 text-xs text-purple-800/70 dark:text-purple-200/70">
                        Prev: {movie.previous_status}
                      </p>
                    )}
                  </td>

                  <td className="px-4 py-4 max-w-[260px]">
                    {movie.detected_dates?.length ? (
                      <div className="flex flex-wrap gap-1">
                        {movie.detected_dates.map((d, dIdx) => (
                          <span
                            key={d}
                            className={`px-2 py-0.5 rounded-lg text-xs font-semibold border ${
                              DATE_PILL_COLORS[dIdx % DATE_PILL_COLORS.length]
                            }`}
                          >
                            {d}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-xs text-purple-400">—</span>
                    )}
                    {movie.detected_showtimes?.length > 0 && (
                      <p className="mt-1 text-xs text-indigo-900/75 dark:text-purple-200/75 truncate">
                        {movie.detected_showtimes.slice(0, 3).join(", ")}
                        {movie.detected_showtimes.length > 3 ? "…" : ""}
                      </p>
                    )}
                    {(movie.target_movie || movie.target_date || movie.watch_after_date) && (
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {movie.target_movie && (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-gradient-to-r from-violet-500 to-purple-600 text-white">
                            Movie: {movie.target_movie}
                          </span>
                        )}
                        {movie.target_date && (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-gradient-to-r from-amber-400 to-orange-500 text-indigo-950">
                            Date: {movie.target_date}
                          </span>
                        )}
                        {movie.watch_after_date && (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-gradient-to-r from-blue-500 to-cyan-500 text-white">
                            After: {movie.watch_after_date}
                          </span>
                        )}
                      </div>
                    )}
                  </td>

                  <td className="px-4 py-4 whitespace-nowrap text-xs text-purple-900/80 dark:text-purple-200/80">
                    <div>{formatTimestamp(movie.last_checked)}</div>
                    <div className="mt-0.5 capitalize text-purple-600 dark:text-cyan-300 font-semibold">
                      Alert: {movie.notification_preference}
                    </div>
                  </td>

                  <td className="px-5 py-4 text-right">
                    <div className="inline-flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => onCheckNow(movie.id)}
                        disabled={isChecking}
                        title="Check availability now"
                        className="p-2 rounded-xl bg-blue-500/15 text-blue-700 dark:text-cyan-300 hover:bg-blue-500 hover:text-white disabled:opacity-50 transition-colors"
                      >
                        <RefreshCw
                          className={`w-4 h-4 ${isChecking ? "animate-spin" : ""}`}
                        />
                      </button>

                      <button
                        type="button"
                        onClick={() => onToggleMonitoring(movie)}
                        title={movie.is_monitoring ? "Pause monitoring" : "Resume monitoring"}
                        className={`p-2 rounded-xl transition-colors ${
                          movie.is_monitoring
                            ? "bg-amber-400/20 text-amber-700 dark:text-amber-300 hover:bg-amber-500 hover:text-white"
                            : "bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500 hover:text-white"
                        }`}
                      >
                        {movie.is_monitoring ? (
                          <Pause className="w-4 h-4" />
                        ) : (
                          <Play className="w-4 h-4" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => onEdit(movie)}
                        title="Edit movie"
                        className="p-2 rounded-xl bg-violet-500/15 text-violet-700 dark:text-violet-300 hover:bg-violet-600 hover:text-white transition-colors"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => onDelete(movie)}
                        title="Delete movie"
                        className="p-2 rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-300 hover:bg-gradient-to-r hover:from-rose-500 hover:to-orange-500 hover:text-white transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
