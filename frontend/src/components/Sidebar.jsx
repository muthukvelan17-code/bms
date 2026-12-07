import React from "react";
import {
  Clapperboard,
  LayoutDashboard,
  History,
  Settings,
  Sun,
  Moon,
  Activity,
  X,
  Sparkles,
} from "lucide-react";

const NAV_ITEMS = [
  {
    id: "dashboard",
    label: "Dashboard",
    icon: LayoutDashboard,
    activeGradient:
      "bg-gradient-to-r from-cyan-400 via-blue-500 to-emerald-400 text-white shadow-lg shadow-cyan-500/30",
  },
  {
    id: "history",
    label: "Monitoring History",
    icon: History,
    activeGradient:
      "bg-gradient-to-r from-violet-500 via-purple-500 to-fuchsia-500 text-white shadow-lg shadow-fuchsia-500/30",
  },
  {
    id: "settings",
    label: "Notification Settings",
    icon: Settings,
    activeGradient:
      "bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 text-white shadow-lg shadow-orange-500/30",
  },
];

export default function Sidebar({
  activeTab,
  onSelectTab,
  darkMode,
  onToggleDarkMode,
  schedulerRunning,
  checkInterval,
  mobileOpen,
  onCloseMobile,
}) {
  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-purple-950/60 backdrop-blur-sm lg:hidden"
          onClick={onCloseMobile}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 w-68 w-64 bg-gradient-to-b from-indigo-700 via-purple-700 to-violet-900 dark:from-[#20104a] dark:via-[#2b145c] dark:to-[#160b35] text-white border-r border-purple-400/30 flex flex-col shadow-2xl shadow-purple-950/30 transition-transform duration-300 lg:static lg:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="h-1.5 w-full bg-gradient-to-r from-cyan-400 via-emerald-400 via-yellow-400 to-orange-500 animate-aurora gradient-border-top" />

        <div className="flex items-center justify-between px-5 py-5 border-b border-white/15">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-400 via-orange-500 to-pink-500 text-white flex items-center justify-center shadow-lg shadow-orange-500/40 animate-floatSlow">
              <Clapperboard className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-sm font-extrabold tracking-tight text-white leading-tight flex items-center gap-1">
                Movie Booking
                <Sparkles className="w-3.5 h-3.5 text-yellow-300" />
              </h1>
              <p className="text-xs font-medium text-cyan-200/90">
                Smart Alert Studio
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 rounded-xl text-purple-100 hover:bg-white/15"
            aria-label="Close sidebar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 p-3.5 space-y-2">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectTab(item.id);
                  onCloseMobile();
                }}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-semibold transition-all duration-200 ${
                  active
                    ? `${item.activeGradient} scale-[1.02]`
                    : "text-purple-100/85 hover:bg-white/15 hover:text-white hover:translate-x-1"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/15 space-y-3">
          <div className="rounded-2xl bg-gradient-to-br from-white/15 to-white/5 p-3.5 border border-white/20 backdrop-blur-md">
            <div className="flex items-center justify-between text-xs font-semibold mb-1.5">
              <span className="text-cyan-100 flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-emerald-300" />
                Live Scheduler
              </span>
              <span
                className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-bold ${
                  schedulerRunning
                    ? "bg-emerald-400/25 text-emerald-200 border border-emerald-300/40"
                    : "bg-amber-400/25 text-amber-200 border border-amber-300/40"
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    schedulerRunning ? "bg-emerald-300 animate-pulse" : "bg-amber-300"
                  }`}
                />
                {schedulerRunning ? "Active" : "Idle"}
              </span>
            </div>
            <p className="text-xs text-purple-100/85">
              Scanning every{" "}
              <span className="font-bold text-yellow-300">{checkInterval || 5} min</span>
            </p>
          </div>

          <button
            type="button"
            onClick={onToggleDarkMode}
            className="w-full flex items-center justify-between px-4 py-2.5 rounded-2xl text-sm font-semibold bg-white/10 hover:bg-white/20 border border-white/20 text-white transition-all"
          >
            <span className="flex items-center gap-2">
              {darkMode ? (
                <Sun className="w-4 h-4 text-yellow-300" />
              ) : (
                <Moon className="w-4 h-4 text-cyan-200" />
              )}
              {darkMode ? "Vibrant Light" : "Cosmic Dark"}
            </span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-gradient-to-r from-amber-400 to-orange-500 text-indigo-950">
              {darkMode ? "DARK" : "LIGHT"}
            </span>
          </button>
        </div>
      </aside>
    </>
  );
}
