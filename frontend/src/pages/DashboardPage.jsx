import React, { useMemo, useState } from "react";
import { Plus, RefreshCw, Search, Sparkles, Loader2 } from "lucide-react";
import SummaryCards from "../components/SummaryCards";
import MovieTable from "../components/MovieTable";

export default function DashboardPage({
  summary,
  movies,
  checkingId,
  checkingAll,
  onQuickAddUrl,
  onOpenAddModal,
  onOpenEditModal,
  onCheckNow,
  onCheckAll,
  onToggleMonitoring,
  onDeleteMovie,
}) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [cityFilter, setCityFilter] = useState("ALL");
  const [quickUrl, setQuickUrl] = useState("");
  const [watchFutureOnly, setWatchFutureOnly] = useState(true);
  const [quickAdding, setQuickAdding] = useState(false);

  const handleQuickSubmit = async (e) => {
    e.preventDefault();
    const trimmed = quickUrl.trim();
    if (!trimmed) return;
    setQuickAdding(true);
    try {
      await onQuickAddUrl(trimmed, watchFutureOnly);
      setQuickUrl("");
    } finally {
      setQuickAdding(false);
    }
  };

  const cities = useMemo(() => {
    const set = new Set(movies.map((m) => m.city).filter(Boolean));
    return Array.from(set).sort();
  }, [movies]);

  const filteredMovies = useMemo(() => {
    return movies.filter((m) => {
      if (statusFilter !== "ALL" && m.current_status !== statusFilter) {
        return false;
      }
      if (cityFilter !== "ALL" && m.city !== cityFilter) {
        return false;
      }
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const hay = `${m.movie_name} ${m.target_movie || ""} ${m.target_date || ""} ${m.city} ${m.theatre || ""} ${m.booking_url}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [movies, search, statusFilter, cityFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Availability Dashboard
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Track BookMyShow movie ticket openings responsibly and get instant one-time alerts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onCheckAll}
            disabled={checkingAll || !movies.length}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${checkingAll ? "animate-spin" : ""}`} />
            {checkingAll ? "Checking..." : "Check All Now"}
          </button>

          <button
            type="button"
            onClick={onOpenAddModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add Movie
          </button>
        </div>
      </div>

      <SummaryCards summary={summary} />

      <form
        onSubmit={handleQuickSubmit}
        className="bg-white dark:bg-slate-900 border border-indigo-200/80 dark:border-indigo-900/70 rounded-2xl p-4 shadow-sm space-y-2.5"
      >
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Sparkles className="w-4 h-4 text-indigo-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={quickUrl}
              onChange={(e) => setQuickUrl(e.target.value)}
              placeholder="Paste any BookMyShow or District.in URL to auto-detect details & start monitoring..."
              className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <button
            type="submit"
            disabled={quickAdding || !quickUrl.trim()}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white shadow-sm whitespace-nowrap"
          >
            {quickAdding ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Auto-Detecting...
              </>
            ) : (
              <>
                <Plus className="w-4 h-4" />
                Auto-Add & Monitor
              </>
            )}
          </button>
        </div>
        <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer">
          <input
            type="checkbox"
            checked={watchFutureOnly}
            onChange={(e) => setWatchFutureOnly(e.target.checked)}
            className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
          />
          If booking is already open for current dates, notify only when future dates open
        </label>
      </form>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by movie, city, theatre, or URL..."
            className="w-full pl-10 pr-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <div className="flex flex-wrap sm:flex-nowrap gap-3">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="ALL">All Statuses</option>
            <option value="BOOKING_OPEN">Booking Open</option>
            <option value="BOOKING_CLOSED">Booking Closed</option>
            <option value="NO_SHOWS_AVAILABLE">No Shows</option>
            <option value="ACCESS_BLOCKED">Access Blocked</option>
            <option value="UNKNOWN">Unknown</option>
          </select>

          <select
            value={cityFilter}
            onChange={(e) => setCityFilter(e.target.value)}
            className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="ALL">All Cities</option>
            {cities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      <MovieTable
        movies={filteredMovies}
        checkingId={checkingId}
        onCheckNow={onCheckNow}
        onToggleMonitoring={onToggleMonitoring}
        onEdit={onOpenEditModal}
        onDelete={onDeleteMovie}
      />
    </div>
  );
}
