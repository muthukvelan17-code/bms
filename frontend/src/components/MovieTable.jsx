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
      <div className="gold-panel rounded-2xl p-10 text-center">
        <p className="text-base font-semibold text-amber-100">
          No movies match your current filter
        </p>
        <p className="mt-1 text-sm text-amber-200/70">
          Click “Add Movie” to monitor a BookMyShow / District URL or test with{" "}
          <code className="px-1.5 py-0.5 rounded bg-amber-950/80 border border-amber-400/35 text-amber-300">
            mock://closed
          </code>
          .
        </p>
      </div>
    );
  }

  return (
    <div className="gold-panel rounded-2xl overflow-hidden">
      <div className="bg-amber-950/40 border-b border-amber-400/45 px-4 py-2.5 flex items-center justify-between text-xs font-bold uppercase tracking-widest text-amber-300">
        <span className="gold-text-glow">Monitored Theatres &amp; Shows ({movies.length})</span>
        <span className="hidden sm:inline text-amber-200/80">Status • Checked • Actions</span>
      </div>

      <div className="divide-y divide-amber-400/20">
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
              className="px-4 py-2.5 hover:bg-amber-400/[0.06] transition-colors"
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
                      className="inline-flex items-center gap-1.5 text-sm font-bold text-amber-50 hover:text-amber-300 transition-colors"
                    >
                      <span className="truncate max-w-[320px] sm:max-w-md">
                        {movie.movie_name}
                      </span>
                      <ExternalLink className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    </a>
                  ) : (
                    <span className="text-sm font-bold text-amber-50">
                      {movie.movie_name}
                    </span>
                  )}

                  <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-950/70 border border-amber-400/35 text-amber-200">
                    {movie.city}
                    {showDifferentTheatre ? ` • ${movie.theatre}` : ""}
                  </span>

                  {(movie.check_interval_seconds || movie.check_interval_minutes) && (
                    <span className="px-2 py-0.5 text-[11px] font-bold rounded-full bg-amber-400/20 text-amber-200 border border-amber-300/60 shadow-[0_0_8px_rgba(251,191,36,0.28)]">
                      {movie.check_interval_seconds
                        ? `Every ${movie.check_interval_seconds} sec`
                        : `Every ${movie.check_interval_minutes} min`}
                    </span>
                  )}

                  {movie.notify_new_shows && (
                    <span className="px-2 py-0.5 text-[11px] font-semibold rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-400/45">
                      New Shows Alert
                    </span>
                  )}

                  {!movie.is_monitoring && (
                    <span className="px-2 py-0.5 text-[11px] font-medium rounded-full bg-slate-900/80 text-slate-300 border border-slate-500/45">
                      Paused
                    </span>
                  )}

                  {movie.detected_dates?.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1">
                      {movie.detected_dates.map((d) => (
                        <span
                          key={d}
                          className="px-1.5 py-0.5 rounded text-[11px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-400/45"
                        >
                          {d}
                        </span>
                      ))}
                    </div>
                  )}

                  {movie.watch_after_date && (
                    <span className="text-[11px] font-medium text-amber-300/90">
                      After: {movie.watch_after_date}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <StatusBadge status={movie.current_status} />

                  <span className="hidden md:inline text-[11px] text-amber-100/70 whitespace-nowrap">
                    {formatTimestamp(movie.last_checked)}
                  </span>

                  <div className="inline-flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => onCheckNow(movie.id)}
                      disabled={isChecking}
                      title="Check availability now"
                      className="p-1.5 rounded-lg text-amber-300 hover:bg-amber-400/20 hover:shadow-[0_0_12px_rgba(251,191,36,0.35)] disabled:opacity-50 transition-all"
                    >
                      <RefreshCw
                        className={`w-3.5 h-3.5 ${isChecking ? "animate-spin" : ""}`}
                      />
                    </button>

                    <button
                      type="button"
                      onClick={() => onToggleMonitoring(movie)}
                      title={movie.is_monitoring ? "Pause monitoring" : "Resume monitoring"}
                      className="p-1.5 rounded-lg text-amber-200/80 hover:bg-amber-400/15 hover:text-amber-200 transition-colors"
                    >
                      {movie.is_monitoring ? (
                        <Pause className="w-3.5 h-3.5" />
                      ) : (
                        <Play className="w-3.5 h-3.5 text-emerald-400" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => onEdit(movie)}
                      title="Edit movie"
                      className="p-1.5 rounded-lg text-amber-200/80 hover:bg-amber-400/15 hover:text-amber-200 transition-colors"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => onDelete(movie)}
                      title="Delete movie"
                      className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/15 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Error banner if check failed/blocked */}
              {movie.last_error && (
                <p className="mt-1 flex items-center gap-1 text-xs text-amber-300">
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
                          className="shrink-0 rounded-lg bg-[#0b0802]/45 border border-amber-400/40 shadow-[0_0_14px_rgba(245,158,11,0.14)] px-2.5 py-1.5 hover:border-amber-300/75 transition-colors"
                        >
                          <div className="flex items-center gap-1.5 whitespace-nowrap">
                            {parsed.title && (
                              <span className="text-xs font-semibold text-amber-50 leading-tight">
                                {parsed.title}
                              </span>
                            )}
                            {parsed.meta && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-950/85 border border-amber-400/45 text-[10px] font-semibold text-amber-300 leading-none">
                                {parsed.meta}
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 text-[11px] font-medium text-amber-200/90 whitespace-nowrap leading-tight">
                            {parsed.times}
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div className="rounded-lg bg-[#0b0802]/45 border border-amber-400/40 px-2.5 py-1 text-xs text-amber-200 whitespace-nowrap">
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
