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
        const hay = `${m.movie_name} ${m.city} ${m.theatre || ""} ${m.booking_url}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [movies, search, statusFilter, cityFilter]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-2.5 py-0.5 mb-1.5 rounded-full bg-amber-400/15 border border-amber-400/45 text-[10px] font-bold tracking-widest uppercase text-amber-300 shadow-[0_0_12px_rgba(251,191,36,0.2)]">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-300 shadow-[0_0_8px_#fde047] animate-pulse" />
            Golden Command Grid
          </div>
          <h2 className="text-2xl font-extrabold tracking-tight text-amber-50 gold-text-glow">
            Availability Dashboard
          </h2>
          <p className="text-sm text-amber-100/75">
            Track BookMyShow &amp; District ticket openings responsibly with instant golden alerts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onCheckAll}
            disabled={checkingAll || !movies.length}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold border border-amber-400/50 bg-[#0d0902]/45 text-amber-200 hover:bg-amber-400/20 hover:border-amber-300 hover:shadow-[0_0_18px_rgba(251,191,36,0.3)] disabled:opacity-50 transition-all"
          >
            <RefreshCw className={`w-4 h-4 ${checkingAll ? "animate-spin" : ""}`} />
            {checkingAll ? "Checking..." : "Check All Now"}
          </button>

          <button
            type="button"
            onClick={onOpenAddModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold gold-btn-primary"
          >
            <Plus className="w-4 h-4" />
            Add Movie
          </button>
        </div>
      </div>

      <SummaryCards summary={summary} />

      <form
        onSubmit={handleQuickSubmit}
        className="gold-panel rounded-2xl p-4 space-y-2.5"
      >
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Sparkles className="w-4 h-4 text-amber-300 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={quickUrl}
              onChange={(e) => setQuickUrl(e.target.value)}
              placeholder="Paste any BookMyShow or District.in URL to auto-detect details & start monitoring..."
              className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-amber-400/40 bg-[#080602]/45 text-amber-50 placeholder-amber-200/50 text-sm focus:outline-none focus:ring-2 focus:ring-amber-300 focus:border-amber-300"
            />
          </div>
          <button
            type="submit"
            disabled={quickAdding || !quickUrl.trim()}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold gold-btn-primary disabled:opacity-50 whitespace-nowrap"
          >
            {quickAdding ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Auto-Detecting...
              </>
            ) : (
              <>
                <Plus className="w-4 h-4" />
                Auto-Add &amp; Monitor
              </>
            )}
          </button>
        </div>
        <label className="inline-flex items-center gap-2 text-xs text-amber-100/80 cursor-pointer">
          <input
            type="checkbox"
            checked={watchFutureOnly}
            onChange={(e) => setWatchFutureOnly(e.target.checked)}
            className="rounded border-amber-400/55 bg-[#080602] text-amber-400 focus:ring-amber-300"
          />
          If booking is already open for current dates, notify only when future dates open
        </label>
      </form>

      <div className="gold-panel rounded-2xl p-3.5 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-amber-300/85 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by theatre, movie, city, or URL..."
            className="w-full pl-10 pr-3.5 py-2 rounded-xl border border-amber-400/35 bg-[#080602]/45 text-amber-50 placeholder-amber-200/50 text-sm focus:outline-none focus:ring-2 focus:ring-amber-300"
          />
        </div>

        <div className="flex flex-wrap sm:flex-nowrap gap-3">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3.5 py-2 rounded-xl border border-amber-400/35 bg-[#0a0702]/80 text-amber-100 text-sm focus:outline-none focus:ring-2 focus:ring-amber-300"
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
            className="px-3.5 py-2 rounded-xl border border-amber-400/35 bg-[#0a0702]/80 text-amber-100 text-sm focus:outline-none focus:ring-2 focus:ring-amber-300"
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
