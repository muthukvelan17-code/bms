import React, { useCallback, useEffect, useState } from "react";
import { Menu, CheckCircle2, AlertCircle, X } from "lucide-react";
import { api } from "./api/client";
import Sidebar from "./components/Sidebar";
import MovieFormModal from "./components/MovieFormModal";
import DashboardPage from "./pages/DashboardPage";
import HistoryPage from "./pages/HistoryPage";
import SettingsPage from "./pages/SettingsPage";

export default function App() {
  const [activeTab, setActiveTab] = useState("dashboard");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(() => {
    return localStorage.getItem("theme") === "dark";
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
      localStorage.setItem("theme", "dark");
    } else {
      root.classList.remove("dark");
      localStorage.setItem("theme", "light");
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
    <div className="min-h-screen flex text-indigo-950 dark:text-purple-50">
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

      <div className="flex-1 flex flex-col min-w-0">
        <header className="lg:hidden flex items-center justify-between px-4 py-3 bg-gradient-to-r from-indigo-700 via-purple-700 to-fuchsia-700 text-white shadow-md">
          <span className="font-extrabold text-sm tracking-tight">Movie Booking Alert Studio</span>
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="p-2 rounded-xl bg-white/15 hover:bg-white/25"
            aria-label="Open navigation"
          >
            <Menu className="w-5 h-5" />
          </button>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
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
        <div className="fixed bottom-5 right-5 z-50 max-w-sm flex items-start gap-2.5 px-4 py-3.5 rounded-2xl shadow-2xl border border-purple-300/60 dark:border-purple-500/40 bg-white/95 dark:bg-[#23144a]/95 backdrop-blur-xl text-sm animate-fadeSlideUp">
          {toast.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-500 mt-0.5 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-orange-500 mt-0.5 shrink-0" />
          )}
          <span className="flex-1 font-medium text-indigo-950 dark:text-purple-50">{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-purple-400 hover:text-purple-600"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
