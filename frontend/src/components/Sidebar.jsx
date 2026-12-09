import React from "react";
import {
  LayoutDashboard,
  History,
  Settings,
  Sun,
  Moon,
  Activity,
  X,
} from "lucide-react";

const NAV_ITEMS = [
  { id: "dashboard", label: "Command Dashboard", icon: LayoutDashboard },
  { id: "history", label: "Telemetry & Alerts", icon: History },
  { id: "settings", label: "System Settings", icon: Settings },
];

function DoomCrestIcon() {
  return (
    <svg viewBox="0 0 36 36" className="w-6 h-6" aria-hidden="true">
      <path
        d="M18 3C11.5 3 7.5 8 6.5 15L5 29c4.5 2.5 9 4 13 4s8.5-1.5 13-4l-1.5-14C28.5 8 24.5 3 18 3Z"
        fill="#052e16"
        stroke="#4ade80"
        strokeWidth="1.6"
      />
      <path
        d="M18 7.5c-4.5 0-6.8 3.2-7 8-.2 4.6 1.5 10.2 3.8 12.2 1.2 1 5.2 1 6.4 0 2.3-2 4-7.6 3.8-12.2-.2-4.8-2.5-8-7-8Z"
        fill="#1e293b"
        stroke="#94a3b8"
        strokeWidth="1.1"
      />
      <polygon points="12.5,14.5 16.5,15.8 15.5,17 12.6,16.2" fill="#4ade80" />
      <polygon points="23.5,14.5 19.5,15.8 20.5,17 23.4,16.2" fill="#4ade80" />
      <rect x="15" y="21.5" width="6" height="3.5" rx="1" fill="#020617" stroke="#64748b" strokeWidth="0.8" />
    </svg>
  );
}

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
          className="fixed inset-0 z-30 bg-black/75 backdrop-blur-sm lg:hidden"
          onClick={onCloseMobile}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-[#040c08]/92 backdrop-blur-xl text-emerald-50 border-r border-emerald-500/30 flex flex-col shadow-[6px_0_32px_rgba(16,185,129,0.14)] transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between px-5 py-5 border-b border-emerald-500/25">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-950/90 border border-emerald-400/55 flex items-center justify-center shadow-[0_0_16px_rgba(34,197,94,0.4)]">
              <DoomCrestIcon />
            </div>
            <div>
              <h1 className="text-sm font-extrabold tracking-widest uppercase text-emerald-300 doom-text-glow leading-tight">
                DOOMSDAY
              </h1>
              <p className="text-[11px] font-medium tracking-wider uppercase text-emerald-500/90">
                Booking Control
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden p-1 rounded-lg text-emerald-300 hover:bg-emerald-500/15"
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
                    ? "bg-emerald-500/20 text-emerald-300 border border-emerald-400/55 shadow-[0_0_20px_rgba(34,197,94,0.22)]"
                    : "text-emerald-100/75 border border-transparent hover:text-emerald-200 hover:bg-emerald-500/10 hover:border-emerald-500/25"
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? "text-emerald-400" : "text-emerald-500/75"}`} />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-emerald-500/25 space-y-3">
          <div className="rounded-xl bg-[#07160e]/90 p-3 border border-emerald-500/35 shadow-[0_0_16px_rgba(16,185,129,0.12)]">
            <div className="flex items-center justify-between text-xs font-semibold mb-1">
              <span className="text-emerald-200 flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-emerald-400" />
                CORE SCHEDULER
              </span>
              <span
                className={`inline-flex items-center gap-1.5 font-bold ${
                  schedulerRunning ? "text-emerald-400" : "text-rose-400"
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    schedulerRunning
                      ? "bg-emerald-400 shadow-[0_0_8px_#4ade80] animate-pulse"
                      : "bg-rose-400"
                  }`}
                />
                {schedulerRunning ? "ONLINE" : "IDLE"}
              </span>
            </div>
            <p className="text-xs text-emerald-300/75">
              Pulse scan every {checkInterval || 5} min
            </p>
          </div>

          <button
            type="button"
            onClick={onToggleDarkMode}
            className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold uppercase tracking-wider border border-emerald-500/30 bg-[#07140d]/85 hover:bg-emerald-500/15 text-emerald-200 transition-colors"
          >
            <span className="flex items-center gap-2">
              {darkMode ? (
                <Moon className="w-4 h-4 text-emerald-400" />
              ) : (
                <Sun className="w-4 h-4 text-emerald-300" />
              )}
              Doomsday Contrast
            </span>
            <span className="text-emerald-400">{darkMode ? "DEEP" : "STD"}</span>
          </button>
        </div>
      </aside>
    </>
  );
}
