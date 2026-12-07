import React, { useMemo, useState } from "react";
import { Plus, RefreshCw, Search, Sparkles, Loader2, LayoutGrid, Table2 } from "lucide-react";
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
  const [viewMode, setViewMode] = useState("cards");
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
          <h2 className="text-3xl font-extrabold tracking-tight bg-gradient-to-r from-blue-600 via-purple-600 via-fuchsia-500 to-orange-500 bg-clip-text text-transparent">
            Availability Dashboard
          </h2>
          <p className="text-sm font-medium text-indigo-900/75 dark:text-purple-200/80">
            Track BookMyShow & District ticket openings with instant multi-recipient alerts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onCheckAll}
            disabled={checkingAll || !movies.length}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-sm font-bold bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 hover:brightness-105 text-white shadow-md shadow-orange-500/25 disabled:opacity-50 transition-all"
          >
            <RefreshCw className={`w-4 h-4 ${checkingAll ? "animate-spin" : ""}`} />
            {checkingAll ? "Checking..." : "Check All Now"}
          </button>

          <button
            type="button"
            onClick={onOpenAddModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-sm font-bold bg-gradient-to-r from-emerald-400 via-teal-500 to-blue-600 hover:brightness-105 text-white shadow-md shadow-emerald-500/30 transition-all"
          >
            <Plus className="w-4 h-4" />
            Add Movie / Filter
          </button>
        </div>
      </div>

      <SummaryCards summary={summary} />

      <form
        onSubmit={handleQuickSubmit}
        className="relative overflow-hidden glass-panel rounded-3xl p-4 sm:p-5 space-y-3"
      >
        <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-blue-500 via-purple-500 via-pink-500 to-yellow-400" />
        <div className="flex flex-col sm:flex-row gap-3 pt-1">
          <div className="relative flex-1">
            <Sparkles className="w-4 h-4 text-fuchsia-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={quickUrl}
              onChange={(e) => setQuickUrl(e.target.value)}
              placeholder="Paste any BookMyShow or District.in URL to auto-detect details & start monitoring..."
              className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-purple-300/70 dark:border-purple-500/40 bg-white/90 dark:bg-[#190e38]/90 text-sm focus:outline-none focus:ring-2 focus:ring-fuchsia-500"
            />
          </div>
          <button
            type="submit"
            disabled={quickAdding || !quickUrl.trim()}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl text-sm font-bold bg-gradient-to-r from-violet-600 via-fuchsia-600 to-orange-500 hover:brightness-110 disabled:opacity-50 text-white shadow-lg shadow-fuchsia-500/25 whitespace-nowrap transition-all"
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
        <label className="inline-flex items-center gap-2 text-xs font-medium text-purple-900/80 dark:text-purple-200/85 cursor-pointer">
          <input
            type="checkbox"
            checked={watchFutureOnly}
            onChange={(e) => setWatchFutureOnly(e.target.checked)}
            className="rounded border-purple-400 text-fuchsia-600 focus:ring-fuchsia-500"
          />
          If booking is already open for current dates, notify only when future dates open
        </label>
      </form>

      <div className="glass-panel rounded-2xl p-4 flex flex-col lg:flex-row gap-3 items-stretch lg:items-center">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-purple-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by movie, theatre, date, city, or URL..."
            className="w-full pl-10 pr-3.5 py-2 rounded-xl border border-purple-200/80 dark:border-purple-500/35 bg-white/90 dark:bg-[#190e38]/90 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3.5 py-2 rounded-xl border border-purple-200/80 dark:border-purple-500/35 bg-white/90 dark:bg-[#190e38]/90 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-cyan-500"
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
            className="px-3.5 py-2 rounded-xl border border-purple-200/80 dark:border-purple-500/35 bg-white/90 dark:bg-[#190e38]/90 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-cyan-500"
          >
            <option value="ALL">All Cities</option>
            {cities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <div className="inline-flex p-1 rounded-xl bg-purple-100/80 dark:bg-[#170d33] border border-purple-200/70 dark:border-purple-500/30">
            <button
              type="button"
              onClick={() => setViewMode("cards")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                viewMode === "cards"
                  ? "bg-gradient-to-r from-violet-600 to-blue-500 text-white shadow-sm"
                  : "text-purple-800 dark:text-purple-200"
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              Cards
            </button>
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                viewMode === "table"
                  ? "bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-sm"
                  : "text-purple-800 dark:text-purple-200"
              }`}
            >
              <Table2 className="w-3.5 h-3.5" />
              Table
            </button>
          </div>
        </div>
      </div>

      <MovieTable
        movies={filteredMovies}
        viewMode={viewMode}
        checkingId={checkingId}
        onCheckNow={onCheckNow}
        onToggleMonitoring={onToggleMonitoring}
        onEdit={onOpenEditModal}
        onDelete={onDeleteMovie}
      />
    </div>
  );
}
