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
    <div className="space-y-6 animate-fadeSlideUp">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-3xl font-extrabold tracking-tight bg-gradient-to-r from-violet-600 via-purple-600 via-fuchsia-500 to-orange-500 bg-clip-text text-transparent">
            Monitoring History & Alerts
          </h2>
          <p className="text-sm font-medium text-indigo-900/75 dark:text-purple-200/80">
            Automatically retains the latest 20 entries; older entries are pruned cleanly.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={selectedMovieId}
            onChange={(e) => setSelectedMovieId(e.target.value)}
            className="px-3.5 py-2 rounded-xl border border-purple-200/80 dark:border-purple-500/35 bg-white/90 dark:bg-[#190e38]/90 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-violet-500"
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
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold bg-gradient-to-r from-cyan-500 to-blue-600 hover:brightness-110 text-white shadow-md shadow-cyan-500/25 transition-all"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>

          <button
            type="button"
            onClick={handleClearCurrentTab}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold bg-gradient-to-r from-rose-500 to-orange-500 hover:brightness-110 text-white shadow-md shadow-rose-500/25 transition-all"
          >
            <Trash2 className="w-4 h-4" />
            Clear All
          </button>
        </div>
      </div>

      <div className="inline-flex p-1.5 rounded-2xl glass-panel gap-1">
        <button
          type="button"
          onClick={() => setView("checks")}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all ${
            view === "checks"
              ? "bg-gradient-to-r from-blue-500 via-indigo-500 to-violet-600 text-white shadow-md"
              : "text-purple-800 dark:text-purple-200 hover:bg-purple-500/10"
          }`}
        >
          <HistoryIcon className="w-4 h-4" />
          Check History ({history.length})
        </button>
        <button
          type="button"
          onClick={() => setView("notifications")}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all ${
            view === "notifications"
              ? "bg-gradient-to-r from-amber-400 via-orange-500 to-fuchsia-600 text-white shadow-md"
              : "text-purple-800 dark:text-purple-200 hover:bg-purple-500/10"
          }`}
        >
          <Bell className="w-4 h-4" />
          Notification History ({notifications.length})
        </button>
      </div>

      {view === "checks" ? (
        <div className="glass-panel rounded-3xl overflow-hidden">
          {!history.length ? (
            <div className="p-12 text-center text-sm font-medium text-purple-800/75 dark:text-purple-200/75">
              No monitoring checks recorded yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-purple-200/70 dark:border-purple-500/30 bg-gradient-to-r from-blue-500/15 via-violet-500/15 to-emerald-500/15 text-xs font-extrabold uppercase tracking-wider text-purple-900 dark:text-purple-100">
                    <th className="px-5 py-4">Checked At</th>
                    <th className="px-4 py-4">Movie / Theatre</th>
                    <th className="px-4 py-4">Previous Status</th>
                    <th className="px-4 py-4">Current Status</th>
                    <th className="px-4 py-4">Detected Dates / Errors</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-purple-200/50 dark:divide-purple-500/20">
                  {history.map((item) => (
                    <tr
                      key={item.id}
                      className="hover:bg-gradient-to-r hover:from-blue-500/10 hover:via-purple-500/5 hover:to-emerald-500/10 transition-colors"
                    >
                      <td className="px-5 py-3.5 whitespace-nowrap text-xs font-semibold text-purple-900/80 dark:text-purple-200/85">
                        {formatTimestamp(item.checked_at)}
                      </td>
                      <td className="px-4 py-3.5 font-bold text-indigo-950 dark:text-white">
                        {item.movie_name || `Movie #${item.movie_id}`}
                        {item.city && (
                          <span className="ml-1.5 text-xs font-semibold text-cyan-700 dark:text-cyan-300">
                            ({item.city})
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        {item.previous_status ? (
                          <StatusBadge status={item.previous_status} />
                        ) : (
                          <span className="text-xs text-purple-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusBadge status={item.status} />
                      </td>
                      <td className="px-4 py-3.5 max-w-md">
                        {item.detected_dates?.length > 0 && (
                          <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                            Dates: {item.detected_dates.join(", ")}
                          </p>
                        )}
                        {item.error_message ? (
                          <p className="flex items-start gap-1 text-xs font-medium text-orange-700 dark:text-amber-300">
                            <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                            <span>{item.error_message}</span>
                          </p>
                        ) : (
                          !item.detected_dates?.length && (
                            <span className="text-xs text-purple-400">No errors</span>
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
        <div className="space-y-3">
          {!notifications.length ? (
            <div className="glass-panel rounded-3xl p-12 text-center text-sm font-medium text-purple-800/75 dark:text-purple-200/75">
              No notifications have been triggered yet. Alerts fire once when booking opens.
            </div>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                className="relative overflow-hidden glass-panel rounded-2xl p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4"
              >
                <div className="absolute inset-y-0 left-0 w-1.5 bg-gradient-to-b from-amber-400 via-orange-500 to-fuchsia-600" />
                <div className="space-y-2 pl-2 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-sm text-indigo-950 dark:text-white">
                      {n.movie_name || `Movie #${n.movie_id}`}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold uppercase bg-gradient-to-r from-violet-500 to-blue-500 text-white">
                      {n.notification_type}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-bold uppercase ${
                        n.delivery_status === "sent"
                          ? "bg-gradient-to-r from-emerald-500 to-green-500 text-white"
                          : "bg-gradient-to-r from-rose-500 to-orange-500 text-white"
                      }`}
                    >
                      {n.delivery_status}
                    </span>
                  </div>
                  <pre className="whitespace-pre-wrap text-xs text-indigo-950 dark:text-purple-100 bg-white/80 dark:bg-[#190e38]/90 p-3.5 rounded-xl border border-purple-200/70 dark:border-purple-500/30">
                    {n.message}
                  </pre>
                </div>
                <div className="text-xs font-semibold text-purple-800/75 dark:text-purple-200/80 whitespace-nowrap">
                  {formatTimestamp(n.sent_at)}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
