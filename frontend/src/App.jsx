import React, { useCallback, useEffect, useState } from "react";
import { Menu, CheckCircle2, AlertCircle, X } from "lucide-react";
import { api } from "./api/client";
import Sidebar from "./components/Sidebar";
import DoomsdayBackdrop from "./components/DoomsdayBackdrop";
import MovieFormModal from "./components/MovieFormModal";
import DashboardPage from "./pages/DashboardPage";
import HistoryPage from "./pages/HistoryPage";
import SettingsPage from "./pages/SettingsPage";

export default function App() {
  const [activeTab, setActiveTab] = useState("dashboard");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(() => {
    return localStorage.getItem("doom_theme") !== "light";
  });

  const [summary, setSummary] = useState(null);
  const [movies, setMovies] = useState([]);
  const [settings, setSettings] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingMovie, setEditingMovie] = useState(null);
  const [submittingMovie, setSubmittingMovie] = useState(false);
  const [checkingId, setCheckingId] = useState(null);
  const [checkingAll, setCheckingAll] = useState(false);

  const [toast, setToast] = useState(null);

  const showToast = useCallback((type, message) => {
    setToast({ type, message });
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add("dark");
      localStorage.setItem("doom_theme", "dark");
    } else {
      root.classList.remove("dark");
      localStorage.setItem("doom_theme", "light");
    }
  }, [darkMode]);

  const fetchAll = useCallback(async () => {
    try {
      const [dashRes, moviesRes, settingsRes] = await Promise.all([
        api.getDashboard(),
        api.getMovies(),
        api.getSettings(),
      ]);
      setSummary(dashRes);
      setMovies(moviesRes.movies || []);
      setSettings(settingsRes.settings || null);
    } catch (err) {
      showToast("error", err.message || "Unable to reach backend API.");
    }
  }, [showToast]);

  useEffect(() => {
    fetchAll();
    const interval = setInterval(fetchAll, 30000);
    return () => clearInterval(interval);
  }, [fetchAll]);

  const getDefaultPreference = () => {
    if (settings?.email_enabled && settings?.telegram_enabled) return "both";
    if (settings?.email_enabled) return "email";
    if (settings?.telegram_enabled) return "telegram";
    return "email";
  };

  const handleQuickAddUrl = async (bookingUrl, watchOnlyFutureDates) => {
    try {
      const res = await api.createMovie({
        booking_url: bookingUrl,
        notification_preference: getDefaultPreference(),
        watch_only_future_dates: watchOnlyFutureDates,
        check_immediately: true,
      });
      const added = res.movie;
      showToast(
        "success",
        `Auto-detected "${added.movie_name}" (${added.city}) — ${added.current_status}`
      );
      await fetchAll();
    } catch (err) {
      showToast("error", err.message || "Could not add URL.");
      throw err;
    }
  };

  const handleSaveMovie = async (payload) => {
    setSubmittingMovie(true);
    try {
      if (editingMovie) {
        await api.updateMovie(editingMovie.id, payload);
        showToast("success", `Updated "${payload.movie_name}".`);
      } else {
        await api.createMovie(payload);
        showToast("success", `Added "${payload.movie_name}" to monitor.`);
      }
      setModalOpen(false);
      setEditingMovie(null);
      await fetchAll();
    } finally {
      setSubmittingMovie(false);
    }
  };

  const handleCheckNow = async (movieId) => {
    setCheckingId(movieId);
    try {
      const res = await api.checkMovie(movieId);
      const status = res.movie?.current_status || "UNKNOWN";
      showToast("success", `Checked "${res.movie?.movie_name}": ${status}`);
      await fetchAll();
    } catch (err) {
      showToast("error", err.message || "Manual check failed.");
    } finally {
      setCheckingId(null);
    }
  };

  const handleCheckAll = async () => {
    setCheckingAll(true);
    try {
      const res = await api.checkAllMovies();
      showToast("success", `Completed check for ${res.checked_count} active movie(s).`);
      await fetchAll();
    } catch (err) {
      showToast("error", err.message || "Check all failed.");
    } finally {
      setCheckingAll(false);
    }
  };

  const handleToggleMonitoring = async (movie) => {
    try {
      if (movie.is_monitoring) {
        await api.pauseMovie(movie.id);
        showToast("success", `Paused monitoring for "${movie.movie_name}".`);
      } else {
        await api.resumeMovie(movie.id);
        showToast("success", `Resumed monitoring for "${movie.movie_name}".`);
      }
      await fetchAll();
    } catch (err) {
      showToast("error", err.message || "Failed to update monitoring state.");
    }
  };

  const handleDeleteMovie = async (movie) => {
    if (!window.confirm(`Delete "${movie.movie_name}" and its history?`)) {
      return;
    }
    try {
      await api.deleteMovie(movie.id);
      showToast("success", `Deleted "${movie.movie_name}".`);
      await fetchAll();
    } catch (err) {
      showToast("error", err.message || "Failed to delete movie.");
    }
  };

  return (
    <div className="min-h-screen flex relative doomsday-backdrop text-emerald-50 overflow-x-hidden">
      <DoomsdayBackdrop backdropUrl={settings?.custom_backdrop_url || ""} />
      <div className="pointer-events-none fixed -top-28 right-10 w-[34rem] h-[34rem] rounded-full bg-emerald-500/15 blur-[130px] doom-energy-pulse z-0" />
      <div className="pointer-events-none fixed bottom-0 left-64 w-[28rem] h-[28rem] rounded-full bg-green-400/10 blur-[120px] z-0" />

      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((prev) => !prev)}
        schedulerRunning={summary?.scheduler_running}
        checkInterval={summary?.check_interval}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="relative z-10 flex-1 flex flex-col min-w-0">
        <header className="lg:hidden flex items-center justify-between px-4 py-3 bg-[#06100b]/95 border-b border-emerald-500/35 text-emerald-100 shadow-[0_0_20px_rgba(16,185,129,0.2)]">
          <span className="font-bold text-sm tracking-wider uppercase text-emerald-300 doom-text-glow">
            DOOMSDAY // Ticket Monitor
          </span>
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="p-2 rounded-lg text-emerald-300 hover:bg-emerald-500/20 border border-emerald-500/30"
            aria-label="Open navigation"
          >
            <Menu className="w-5 h-5" />
          </button>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-7 max-w-7xl w-full mx-auto">
          {activeTab === "dashboard" && (
            <DashboardPage
              summary={summary}
              movies={movies}
              checkingId={checkingId}
              checkingAll={checkingAll}
              onQuickAddUrl={handleQuickAddUrl}
              onOpenAddModal={() => {
                setEditingMovie(null);
                setModalOpen(true);
              }}
              onOpenEditModal={(movie) => {
                setEditingMovie(movie);
                setModalOpen(true);
              }}
              onCheckNow={handleCheckNow}
              onCheckAll={handleCheckAll}
              onToggleMonitoring={handleToggleMonitoring}
              onDeleteMovie={handleDeleteMovie}
            />
          )}

          {activeTab === "history" && <HistoryPage movies={movies} />}

          {activeTab === "settings" && (
            <SettingsPage
              settings={settings}
              onSettingsSaved={(updated) => {
                setSettings(updated);
                fetchAll();
              }}
              onToast={showToast}
            />
          )}
        </main>
      </div>

      <MovieFormModal
        open={modalOpen}
        initialMovie={editingMovie}
        defaultPreference={getDefaultPreference()}
        submitting={submittingMovie}
        onClose={() => {
          setModalOpen(false);
          setEditingMovie(null);
        }}
        onSubmit={handleSaveMovie}
      />

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 max-w-sm flex items-start gap-2.5 px-4 py-3 rounded-xl doom-panel-strong text-sm">
          {toast.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-400 mt-0.5 shrink-0" />
          )}
          <span className="flex-1 text-emerald-50">{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-emerald-400/70 hover:text-emerald-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
