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
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center">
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
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/40 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <th className="px-5 py-3.5">Movie & URL</th>
              <th className="px-4 py-3.5">City / Theatre</th>
              <th className="px-4 py-3.5">Booking Status</th>
              <th className="px-4 py-3.5">Detected Slots</th>
              <th className="px-4 py-3.5">Last Checked</th>
              <th className="px-5 py-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
            {movies.map((movie) => {
              const isChecking = checkingId === movie.id;
              return (
                <tr
                  key={movie.id}
                  className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <td className="px-5 py-4 max-w-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-900 dark:text-white truncate">
                        {movie.movie_name}
                      </span>
                      {!movie.is_monitoring && (
                        <span className="px-2 py-0.5 text-[11px] font-medium rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                          Paused
                        </span>
                      )}
                    </div>
                    <a
                      href={movie.booking_url.startsWith("http") ? movie.booking_url : undefined}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1 inline-flex items-center gap-1 text-xs text-indigo-600 dark:text-indigo-400 hover:underline truncate max-w-full"
                    >
                      <span className="truncate">{movie.booking_url}</span>
                      {movie.booking_url.startsWith("http") && (
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      )}
                    </a>
                    {movie.last_error && (
                      <p className="mt-1 flex items-center gap-1 text-xs text-amber-600 dark:text-amber-400">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{movie.last_error}</span>
                      </p>
                    )}
                  </td>

                  <td className="px-4 py-4">
                    <p className="font-medium text-slate-800 dark:text-slate-200">
                      {movie.city}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {movie.theatre || "Any theatre"}
                    </p>
                  </td>

                  <td className="px-4 py-4">
                    <StatusBadge status={movie.current_status} />
                    {movie.previous_status && (
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        Prev: {movie.previous_status}
                      </p>
                    )}
                  </td>

                  <td className="px-4 py-4 max-w-[260px]">
                    {movie.detected_dates?.length ? (
                      <div className="flex flex-wrap gap-1">
                        {movie.detected_dates.map((d) => (
                          <span
                            key={d}
                            className="px-2 py-0.5 rounded-md text-xs bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"
                          >
                            {d}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-xs text-slate-400">—</span>
                    )}
                    {movie.detected_showtimes?.length > 0 && (
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate">
                        {movie.detected_showtimes.slice(0, 3).join(", ")}
                        {movie.detected_showtimes.length > 3 ? "…" : ""}
                      </p>
                    )}
                    {movie.watch_after_date && (
                      <p className="mt-1 text-[11px] font-medium text-indigo-600 dark:text-indigo-400">
                        Alerting after: {movie.watch_after_date}
                      </p>
                    )}
                    {(movie.target_movie || movie.target_date) && (
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {movie.target_movie && (
                          <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                            Movie: {movie.target_movie}
                          </span>
                        )}
                        {movie.target_date && (
                          <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                            Date: {movie.target_date}
                          </span>
                        )}
                      </div>
                    )}
                  </td>

                  <td className="px-4 py-4 whitespace-nowrap text-xs text-slate-600 dark:text-slate-400">
                    <div>{formatTimestamp(movie.last_checked)}</div>
                    <div className="mt-0.5 capitalize text-slate-400">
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
                        className="p-2 rounded-lg text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 disabled:opacity-50"
                      >
                        <RefreshCw
                          className={`w-4 h-4 ${isChecking ? "animate-spin" : ""}`}
                        />
                      </button>

                      <button
                        type="button"
                        onClick={() => onToggleMonitoring(movie)}
                        title={movie.is_monitoring ? "Pause monitoring" : "Resume monitoring"}
                        className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        {movie.is_monitoring ? (
                          <Pause className="w-4 h-4" />
                        ) : (
                          <Play className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => onEdit(movie)}
                        title="Edit movie"
                        className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => onDelete(movie)}
                        title="Delete movie"
                        className="p-2 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50"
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
