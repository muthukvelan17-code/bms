import React from "react";
import {
  Play,
  Pause,
  RefreshCw,
  Pencil,
  Trash2,
  ExternalLink,
  AlertTriangle,
} from "lucide-react";
import StatusBadge from "./StatusBadge";
import { formatTimestamp } from "../api/client";

function parseShowEntry(entry) {
  const sepIdx = entry.indexOf(": ");
  if (sepIdx === -1 || /^(0?[1-9]|1[0-2]):[0-5]\d/.test(entry)) {
    return { title: "", meta: "", times: entry };
  }
  const rawTitle = entry.slice(0, sepIdx).trim();
  const times = entry.slice(sepIdx + 2).trim();
  const metaMatch = rawTitle.match(/^(.*?)\s+\(([^()]+,\s*[^()]+)\)$/);
  if (metaMatch) {
    return {
      title: metaMatch[1].trim(),
      meta: metaMatch[2].trim(),
      times,
    };
  }
  return { title: rawTitle, meta: "", times };
}

export default function MovieTable({
  movies,
  checkingId,
  onCheckNow,
  onToggleMonitoring,
  onEdit,
  onDelete,
}) {
  if (!movies.length) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-red-100 dark:border-slate-800 rounded-2xl p-10 text-center">
        <p className="text-base font-semibold text-slate-800 dark:text-slate-200">
          No movies match your current view
        </p>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Click “Add Movie” to start monitoring a BookMyShow URL or test with a{" "}
          <code className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
            mock://closed
          </code>{" "}
          fixture.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-slate-900 border border-red-100 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
      <div className="bg-red-600 px-4 py-2.5 flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-white">
        <span>Monitored Theatres &amp; Shows ({movies.length})</span>
        <span className="hidden sm:inline opacity-90">Status • Checked • Actions</span>
      </div>

      <div className="divide-y divide-red-100/80 dark:divide-slate-800">
        {movies.map((movie) => {
          const isChecking = checkingId === movie.id;
          const hasNamedShows = movie.detected_showtimes?.some(
            (s) => s.includes(": ") && !/^(0?[1-9]|1[0-2]):[0-5]\d/.test(s)
          );
          const showDifferentTheatre =
            movie.theatre &&
            movie.theatre.trim().toLowerCase() !== movie.movie_name.trim().toLowerCase();

          return (
            <div
              key={movie.id}
              className="px-4 py-2.5 hover:bg-rose-50/30 dark:hover:bg-slate-800/30 transition-colors"
            >
              {/* Compact top bar: Theatre name + dates on left, status + time + actions on right */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0 flex flex-wrap items-center gap-x-2.5 gap-y-1">
                  {movie.booking_url.startsWith("http") ? (
                    <a
                      href={movie.booking_url}
                      target="_blank"
                      rel="noreferrer"
                      title={movie.booking_url}
                      className="inline-flex items-center gap-1 text-sm font-bold text-slate-900 dark:text-white hover:text-red-600 dark:hover:text-red-400 transition-colors"
                    >
                      <span className="truncate max-w-[320px] sm:max-w-md">
                        {movie.movie_name}
                      </span>
                      <ExternalLink className="w-3.5 h-3.5 text-red-500 shrink-0" />
                    </a>
                  ) : (
                    <span className="text-sm font-bold text-slate-900 dark:text-white">
                      {movie.movie_name}
                    </span>
                  )}

                  <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                    {movie.city}
                    {showDifferentTheatre ? ` • ${movie.theatre}` : ""}
                  </span>

                  {!movie.is_monitoring && (
                    <span className="px-2 py-0.5 text-[11px] font-medium rounded-full bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                      Paused
                    </span>
                  )}

                  {movie.detected_dates?.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1">
                      {movie.detected_dates.map((d) => (
                        <span
                          key={d}
                          className="px-1.5 py-0.5 rounded text-[11px] font-medium bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"
                        >
                          {d}
                        </span>
                      ))}
                    </div>
                  )}

                  {movie.watch_after_date && (
                    <span className="text-[11px] font-medium text-red-600 dark:text-red-400">
                      After: {movie.watch_after_date}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <StatusBadge status={movie.current_status} />

                  <span className="hidden md:inline text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    {formatTimestamp(movie.last_checked)}
                  </span>

                  <div className="inline-flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => onCheckNow(movie.id)}
                      disabled={isChecking}
                      title="Check availability now"
                      className="p-1.5 rounded-lg text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 disabled:opacity-50"
                    >
                      <RefreshCw
                        className={`w-3.5 h-3.5 ${isChecking ? "animate-spin" : ""}`}
                      />
                    </button>

                    <button
                      type="button"
                      onClick={() => onToggleMonitoring(movie)}
                      title={movie.is_monitoring ? "Pause monitoring" : "Resume monitoring"}
                      className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      {movie.is_monitoring ? (
                        <Pause className="w-3.5 h-3.5" />
                      ) : (
                        <Play className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => onEdit(movie)}
                      title="Edit movie"
                      className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => onDelete(movie)}
                      title="Delete movie"
                      className="p-1.5 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Error banner if check failed/blocked */}
              {movie.last_error && (
                <p className="mt-1 flex items-center gap-1 text-xs text-amber-600 dark:text-amber-400">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{movie.last_error}</span>
                </p>
              )}

              {/* Horizontal single-row movies & showtimes directly beneath the theatre name */}
              {movie.detected_showtimes?.length > 0 && (
                <div className="mt-2 flex items-stretch gap-2 overflow-x-auto pb-1">
                  {hasNamedShows ? (
                    movie.detected_showtimes.map((entry, idx) => {
                      const parsed = parseShowEntry(entry);
                      return (
                        <div
                          key={`${idx}-${parsed.title || parsed.times}`}
                          className="shrink-0 rounded-lg bg-rose-50/75 dark:bg-slate-800/80 border border-red-100 dark:border-slate-700 px-2.5 py-1.5"
                        >
                          <div className="flex items-center gap-1.5 whitespace-nowrap">
                            {parsed.title && (
                              <span className="text-xs font-semibold text-slate-900 dark:text-white leading-tight">
                                {parsed.title}
                              </span>
                            )}
                            {parsed.meta && (
                              <span className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-900 border border-red-100 dark:border-slate-700 text-[10px] font-medium text-red-700 dark:text-red-300 leading-none">
                                {parsed.meta}
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 text-[11px] font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap leading-tight">
                            {parsed.times}
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div className="rounded-lg bg-rose-50/75 dark:bg-slate-800/80 border border-red-100 dark:border-slate-700 px-2.5 py-1 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {movie.detected_showtimes.join(" • ")}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
