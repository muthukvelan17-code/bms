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
          <h2 className="text-2xl font-extrabold tracking-tight text-amber-50 gold-text-glow">
            Monitoring History &amp; Alerts
          </h2>
          <p className="text-sm text-amber-100/75">
            Automatically retains the latest 20 entries; older entries are deleted automatically.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={selectedMovieId}
            onChange={(e) => setSelectedMovieId(e.target.value)}
            className="px-3.5 py-2 rounded-xl border border-amber-400/35 bg-[#0a0702]/80 text-amber-100 text-sm focus:outline-none focus:ring-2 focus:ring-amber-300"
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
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-medium border border-amber-400/45 bg-[#0d0902]/45 text-amber-200 hover:bg-amber-400/15"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>

          <button
            type="button"
            onClick={handleClearCurrentTab}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-semibold bg-rose-900/80 hover:bg-rose-800 border border-rose-500/40 text-rose-100 shadow-sm"
          >
            <Trash2 className="w-4 h-4" />
            Clear All
          </button>
        </div>
      </div>

      <div className="inline-flex p-1 rounded-xl bg-[#0b0802]/45 border border-amber-400/35">
        <button
          type="button"
          onClick={() => setView("checks")}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
            view === "checks"
              ? "gold-btn-primary"
              : "text-amber-200/75 hover:text-amber-100"
          }`}
        >
          <HistoryIcon className="w-4 h-4" />
          Check History ({history.length})
        </button>
        <button
          type="button"
          onClick={() => setView("notifications")}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
            view === "notifications"
              ? "gold-btn-primary"
              : "text-amber-200/75 hover:text-amber-100"
          }`}
        >
          <Bell className="w-4 h-4" />
          Notification History ({notifications.length})
        </button>
      </div>

      {view === "checks" ? (
        <div className="gold-panel rounded-2xl overflow-hidden">
          {!history.length ? (
            <div className="p-10 text-center text-sm text-amber-200/70">
              No monitoring checks recorded yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-amber-400/40 bg-amber-950/40 text-xs font-bold uppercase tracking-widest text-amber-300">
                    <th className="px-5 py-3.5">Checked At</th>
                    <th className="px-4 py-3.5">Theatre / Movie</th>
                    <th className="px-4 py-3.5">Previous Status</th>
                    <th className="px-4 py-3.5">Current Status</th>
                    <th className="px-4 py-3.5">Detected Dates / Errors</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-amber-400/15">
                  {history.map((item) => (
                    <tr key={item.id} className="hover:bg-amber-400/[0.06] transition-colors">
                      <td className="px-5 py-3.5 whitespace-nowrap text-xs text-amber-100/75">
                        {formatTimestamp(item.checked_at)}
                      </td>
                      <td className="px-4 py-3.5 font-semibold text-amber-50">
                        {item.movie_name || `Movie #${item.movie_id}`}
                        {item.city && (
                          <span className="ml-1.5 text-xs font-normal text-amber-200/75">
                            ({item.city})
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        {item.previous_status ? (
                          <StatusBadge status={item.previous_status} />
                        ) : (
                          <span className="text-xs text-amber-400/50">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusBadge status={item.status} />
                      </td>
                      <td className="px-4 py-3.5 max-w-md">
                        {item.detected_dates?.length > 0 && (
                          <p className="text-xs text-emerald-300">
                            Dates: {item.detected_dates.join(", ")}
                          </p>
                        )}
                        {item.error_message ? (
                          <p className="flex items-start gap-1 text-xs text-amber-300">
                            <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                            <span>{item.error_message}</span>
                          </p>
                        ) : (
                          !item.detected_dates?.length && (
                            <span className="text-xs text-amber-400/50">No errors</span>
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
        <div className="gold-panel rounded-2xl overflow-hidden">
          {!notifications.length ? (
            <div className="p-10 text-center text-sm text-amber-200/70">
              No notifications have been triggered yet. Alerts fire once when booking opens.
            </div>
          ) : (
            <div className="divide-y divide-amber-400/20">
              {notifications.map((n) => (
                <div key={n.id} className="p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-amber-50">
                        {n.movie_name || `Movie #${n.movie_id}`}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-xs font-semibold uppercase bg-amber-400/15 border border-amber-400/45 text-amber-300">
                        {n.notification_type}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs font-semibold uppercase ${
                          n.delivery_status === "sent"
                            ? "bg-emerald-500/20 text-emerald-300 border border-emerald-400/50"
                            : "bg-rose-950/75 text-rose-300 border border-rose-500/40"
                        }`}
                      >
                        {n.delivery_status}
                      </span>
                    </div>
                    <pre className="whitespace-pre-wrap text-xs text-amber-50/90 bg-[#080602]/60 p-3 rounded-xl border border-amber-400/25">
                      {n.message}
                    </pre>
                  </div>
                  <div className="text-xs text-amber-200/75 whitespace-nowrap">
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
