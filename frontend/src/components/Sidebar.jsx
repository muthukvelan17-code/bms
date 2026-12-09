import React from "react";
import {
  LayoutDashboard,
  History,
  Settings,
  Sun,
  Moon,
  Activity,
  Zap,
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
          className="fixed inset-0 z-30 bg-black/55 lg:hidden"
          onClick={onCloseMobile}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-[#080602]/32 text-amber-50 border-r border-amber-400/35 flex flex-col shadow-[6px_0_28px_rgba(245,158,11,0.14)] transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between px-5 py-5 border-b border-amber-400/25">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-950/70 border border-amber-400/60 flex items-center justify-center shadow-[0_0_18px_rgba(251,191,36,0.45)]">
              <Zap className="w-5 h-5 text-amber-300 drop-shadow-[0_0_8px_rgba(253,224,71,0.8)]" />
            </div>
            <div>
              <h1 className="text-sm font-extrabold tracking-widest uppercase text-amber-300 gold-text-glow leading-tight">
                Movie Booking
              </h1>
              <p className="text-[11px] font-semibold tracking-wider uppercase text-amber-400/85">
                Golden Alert HUD
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden p-1 rounded-lg text-amber-300 hover:bg-amber-500/15"
            aria-label="Close sidebar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1.5">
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
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                  active
                    ? "bg-amber-400/20 text-amber-200 border border-amber-400/60 shadow-[0_0_20px_rgba(251,191,36,0.25)]"
                    : "text-amber-100/80 border border-transparent hover:text-amber-200 hover:bg-amber-400/10 hover:border-amber-400/30"
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? "text-amber-300" : "text-amber-400/75"}`} />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-amber-400/25 space-y-3">
          <div className="rounded-xl bg-[#0e0a03]/45 p-3 border border-amber-400/35 shadow-[0_0_18px_rgba(245,158,11,0.14)]">
            <div className="flex items-center justify-between text-xs font-semibold mb-1">
              <span className="text-amber-200 flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-amber-300" />
                SCHEDULER
              </span>
              <span
                className={`inline-flex items-center gap-1.5 font-bold ${
                  schedulerRunning ? "text-amber-300" : "text-rose-400"
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    schedulerRunning
                      ? "bg-amber-300 shadow-[0_0_8px_#fde047] animate-pulse"
                      : "bg-rose-400"
                  }`}
                />
                {schedulerRunning ? "ACTIVE" : "IDLE"}
              </span>
            </div>
            <p className="text-xs text-amber-200/75">
              Checking every {checkInterval || 5} min
            </p>
          </div>

          <button
            type="button"
            onClick={onToggleDarkMode}
            className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold uppercase tracking-wider border border-amber-400/35 bg-[#0e0a03]/40 hover:bg-amber-400/15 text-amber-200 transition-colors"
          >
            <span className="flex items-center gap-2">
              {darkMode ? (
                <Moon className="w-4 h-4 text-amber-300" />
              ) : (
                <Sun className="w-4 h-4 text-amber-200" />
              )}
              Golden Contrast
            </span>
            <span className="text-amber-300">{darkMode ? "DEEP" : "STD"}</span>
          </button>
        </div>
      </aside>
    </>
  );
}
