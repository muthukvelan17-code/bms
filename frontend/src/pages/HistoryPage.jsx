import React, { useEffect, useState } from "react";
import { RefreshCw, Bell, History as HistoryIcon, AlertCircle, Trash2 } from "lucide-react";
import { api, formatTimestamp } from "../api/client";
import StatusBadge from "../components/StatusBadge";

export default function HistoryPage({ movies }) {
  const [view, setView] = useState("checks"); // checks | notifications
  const [selectedMovieId, setSelectedMovieId] = useState("");
  const [history, setHistory] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadLogs = async () => {
    setLoading(true);
    try {
      const movieId = selectedMovieId ? Number(selectedMovieId) : null;
      const [histRes, notifRes] = await Promise.all([
        api.getHistory(movieId, 150),
        api.getNotifications(movieId, 150),
      ]);
      setHistory(histRes.history || []);
      setNotifications(notifRes.notifications || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLogs();
  }, [selectedMovieId]);

  const handleClearCurrentTab = async () => {
    const label = view === "checks" ? "check history" : "notification history";
    if (!window.confirm(`Delete all ${label} entries?`)) return;
    if (view === "checks") {
      await api.clearHistory();
    } else {
      await api.clearNotifications();
    }
    await loadLogs();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Monitoring History & Alerts
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Automatically retains the latest 20 entries; older entries are deleted automatically.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={selectedMovieId}
            onChange={(e) => setSelectedMovieId(e.target.value)}
            className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="">All Movies</option>
            {movies.map((m) => (
              <option key={m.id} value={m.id}>
                {m.movie_name} ({m.city})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={loadLogs}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-medium border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>

          <button
            type="button"
            onClick={handleClearCurrentTab}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-medium border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 bg-white dark:bg-slate-900 hover:bg-rose-50 dark:hover:bg-rose-950/40"
          >
            <Trash2 className="w-4 h-4" />
            Clear All
          </button>
        </div>
      </div>

      <div className="inline-flex p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800/80">
        <button
          type="button"
          onClick={() => setView("checks")}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            view === "checks"
              ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm"
              : "text-slate-600 dark:text-slate-400"
          }`}
        >
          <HistoryIcon className="w-4 h-4" />
          Check History ({history.length})
        </button>
        <button
          type="button"
          onClick={() => setView("notifications")}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            view === "notifications"
              ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm"
              : "text-slate-600 dark:text-slate-400"
          }`}
        >
          <Bell className="w-4 h-4" />
          Notification History ({notifications.length})
        </button>
      </div>

      {view === "checks" ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
          {!history.length ? (
            <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
              No monitoring checks recorded yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <th className="px-5 py-3.5">Checked At</th>
                    <th className="px-4 py-3.5">Movie</th>
                    <th className="px-4 py-3.5">Previous Status</th>
                    <th className="px-4 py-3.5">Current Status</th>
                    <th className="px-4 py-3.5">Detected Dates / Errors</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {history.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                      <td className="px-5 py-3.5 whitespace-nowrap text-xs text-slate-600 dark:text-slate-400">
                        {formatTimestamp(item.checked_at)}
                      </td>
                      <td className="px-4 py-3.5 font-medium text-slate-900 dark:text-white">
                        {item.movie_name || `Movie #${item.movie_id}`}
                        {item.city && (
                          <span className="ml-1.5 text-xs font-normal text-slate-500">
                            ({item.city})
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        {item.previous_status ? (
                          <StatusBadge status={item.previous_status} />
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusBadge status={item.status} />
                      </td>
                      <td className="px-4 py-3.5 max-w-md">
                        {item.detected_dates?.length > 0 && (
                          <p className="text-xs text-emerald-700 dark:text-emerald-400">
                            Dates: {item.detected_dates.join(", ")}
                          </p>
                        )}
                        {item.error_message ? (
                          <p className="flex items-start gap-1 text-xs text-amber-600 dark:text-amber-400">
                            <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                            <span>{item.error_message}</span>
                          </p>
                        ) : (
                          !item.detected_dates?.length && (
                            <span className="text-xs text-slate-400">No errors</span>
                          )
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
          {!notifications.length ? (
            <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
              No notifications have been triggered yet. Alerts fire once when booking opens.
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {notifications.map((n) => (
                <div key={n.id} className="p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-slate-900 dark:text-white">
                        {n.movie_name || `Movie #${n.movie_id}`}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-xs font-medium uppercase bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300">
                        {n.notification_type}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs font-semibold uppercase ${
                          n.delivery_status === "sent"
                            ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                            : "bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300"
                        }`}
                      >
                        {n.delivery_status}
                      </span>
                    </div>
                    <pre className="whitespace-pre-wrap text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-950 p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                      {n.message}
                    </pre>
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    {formatTimestamp(n.sent_at)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
