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
      <div className="doom-panel rounded-2xl p-10 text-center">
        <p className="text-base font-semibold text-emerald-100">
          No targets match your current filter
        </p>
        <p className="mt-1 text-sm text-emerald-200/65">
          Click “Add Target” to monitor a BookMyShow / District URL or test with{" "}
          <code className="px-1.5 py-0.5 rounded bg-emerald-950/90 border border-emerald-500/35 text-emerald-300">
            mock://closed
          </code>
          .
        </p>
      </div>
    );
  }

  return (
    <div className="doom-panel rounded-2xl overflow-hidden">
      <div className="bg-gradient-to-r from-[#06180e]/95 via-[#092716]/95 to-[#06180e]/95 border-b border-emerald-500/40 px-4 py-2.5 flex items-center justify-between text-xs font-bold uppercase tracking-widest text-emerald-300">
        <span className="doom-text-glow">Monitored Theatres &amp; Shows ({movies.length})</span>
        <span className="hidden sm:inline text-emerald-400/75">Status • Scanned • Controls</span>
      </div>

      <div className="divide-y divide-emerald-500/20">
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
              className="px-4 py-2.5 hover:bg-emerald-500/[0.06] transition-colors"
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
                      className="inline-flex items-center gap-1.5 text-sm font-bold text-emerald-50 hover:text-emerald-300 transition-colors"
                    >
                      <span className="truncate max-w-[320px] sm:max-w-md">
                        {movie.movie_name}
                      </span>
                      <ExternalLink className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    </a>
                  ) : (
                    <span className="text-sm font-bold text-emerald-50">
                      {movie.movie_name}
                    </span>
                  )}

                  <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-950/80 border border-emerald-500/30 text-emerald-200/90">
                    {movie.city}
                    {showDifferentTheatre ? ` • ${movie.theatre}` : ""}
                  </span>

                  {!movie.is_monitoring && (
                    <span className="px-2 py-0.5 text-[11px] font-medium rounded-full bg-amber-950/80 text-amber-300 border border-amber-500/45">
                      Paused
                    </span>
                  )}

                  {movie.detected_dates?.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1">
                      {movie.detected_dates.map((d) => (
                        <span
                          key={d}
                          className="px-1.5 py-0.5 rounded text-[11px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-400/40"
                        >
                          {d}
                        </span>
                      ))}
                    </div>
                  )}

                  {movie.watch_after_date && (
                    <span className="text-[11px] font-medium text-emerald-400/85">
                      After: {movie.watch_after_date}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <StatusBadge status={movie.current_status} />

                  <span className="hidden md:inline text-[11px] text-emerald-200/60 whitespace-nowrap">
                    {formatTimestamp(movie.last_checked)}
                  </span>

                  <div className="inline-flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => onCheckNow(movie.id)}
                      disabled={isChecking}
                      title="Check availability now"
                      className="p-1.5 rounded-lg text-emerald-400 hover:bg-emerald-500/15 hover:shadow-[0_0_10px_rgba(34,197,94,0.3)] disabled:opacity-50 transition-all"
                    >
                      <RefreshCw
                        className={`w-3.5 h-3.5 ${isChecking ? "animate-spin" : ""}`}
                      />
                    </button>

                    <button
                      type="button"
                      onClick={() => onToggleMonitoring(movie)}
                      title={movie.is_monitoring ? "Pause monitoring" : "Resume monitoring"}
                      className="p-1.5 rounded-lg text-emerald-200/75 hover:bg-emerald-500/15 hover:text-emerald-200 transition-colors"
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
                      className="p-1.5 rounded-lg text-emerald-200/75 hover:bg-emerald-500/15 hover:text-emerald-200 transition-colors"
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
                          className="shrink-0 rounded-lg bg-[#030b07]/90 border border-emerald-500/30 shadow-[0_0_12px_rgba(16,185,129,0.1)] px-2.5 py-1.5 hover:border-emerald-400/60 transition-colors"
                        >
                          <div className="flex items-center gap-1.5 whitespace-nowrap">
                            {parsed.title && (
                              <span className="text-xs font-semibold text-emerald-100 leading-tight">
                                {parsed.title}
                              </span>
                            )}
                            {parsed.meta && (
                              <span className="px-1.5 py-0.5 rounded bg-emerald-950/90 border border-emerald-500/40 text-[10px] font-semibold text-emerald-300 leading-none">
                                {parsed.meta}
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 text-[11px] font-medium text-emerald-300/85 whitespace-nowrap leading-tight">
                            {parsed.times}
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div className="rounded-lg bg-[#030b07]/90 border border-emerald-500/30 px-2.5 py-1 text-xs text-emerald-200 whitespace-nowrap">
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
