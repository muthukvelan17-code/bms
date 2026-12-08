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
} from "lucide-react";

const NAV_ITEMS = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "history", label: "Monitoring History", icon: History },
  { id: "settings", label: "Notification Settings", icon: Settings },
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
          className="fixed inset-0 z-30 bg-slate-900/50 lg:hidden"
          onClick={onCloseMobile}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-red-600 dark:bg-red-950 text-white border-r border-red-700 dark:border-red-900 flex flex-col shadow-lg transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between px-5 py-5 border-b border-red-500/70 dark:border-red-900">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-white text-red-600 flex items-center justify-center shadow-sm">
              <Clapperboard className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-sm font-bold tracking-tight text-white leading-tight">
                Movie Booking
              </h1>
              <p className="text-xs text-red-100">
                Alert System
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden p-1 rounded-lg text-red-100 hover:bg-red-500/50"
            aria-label="Close sidebar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1">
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
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                  active
                    ? "bg-white text-red-600 shadow-sm"
                    : "text-white/90 hover:bg-red-500/60"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-red-500/70 dark:border-red-900 space-y-3">
          <div className="rounded-xl bg-red-700/70 dark:bg-red-900/70 p-3 border border-red-500/60 dark:border-red-800">
            <div className="flex items-center justify-between text-xs font-medium mb-1">
              <span className="text-white flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-white" />
                Scheduler
              </span>
              <span
                className={`inline-flex items-center gap-1 font-semibold ${
                  schedulerRunning ? "text-emerald-200" : "text-red-200"
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    schedulerRunning ? "bg-emerald-300 animate-pulse" : "bg-red-300"
                  }`}
                />
                {schedulerRunning ? "Active" : "Idle"}
              </span>
            </div>
            <p className="text-xs text-red-100">
              Checking every {checkInterval || 5} min
            </p>
          </div>

          <button
            type="button"
            onClick={onToggleDarkMode}
            className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium border border-red-400/60 bg-red-700/50 hover:bg-red-500/60 text-white transition-colors"
          >
            <span className="flex items-center gap-2">
              {darkMode ? <Sun className="w-4 h-4 text-amber-300" /> : <Moon className="w-4 h-4 text-white" />}
              {darkMode ? "Light Mode" : "Dark Mode"}
            </span>
            <span className="text-xs text-red-100">{darkMode ? "ON" : "OFF"}</span>
          </button>
        </div>
      </aside>
    </>
  );
}
