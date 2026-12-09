import React from "react";
import {
  Film,
  CheckCircle2,
  Clock,
  CalendarClock,
  Lock,
  Activity,
} from "lucide-react";
import { formatTimestamp } from "../api/client";

export default function SummaryCards({ summary }) {
  const cards = [
    {
      title: "Targets Locked",
      value: summary?.total_movies ?? 0,
      sub: `${summary?.active_monitoring ?? 0} active scans`,
      icon: Film,
      accent: "text-emerald-400 bg-emerald-500/15 ring-1 ring-emerald-400/40",
    },
    {
      title: "Bookings Open",
      value: summary?.available_bookings ?? 0,
      sub: "Slots unlocked",
      icon: CheckCircle2,
      accent: "text-green-300 bg-green-500/20 ring-1 ring-green-400/50 shadow-[0_0_12px_rgba(34,197,94,0.3)]",
    },
    {
      title: "Not Yet Open",
      value: summary?.closed_bookings ?? 0,
      sub: "Closed / No shows",
      icon: Lock,
      accent: "text-rose-400 bg-rose-500/15 ring-1 ring-rose-500/35",
    },
    {
      title: "Last Scan",
      value: summary?.last_checked ? formatTimestamp(summary.last_checked) : "Never",
      sub: "Latest telemetry",
      icon: Clock,
      accent: "text-emerald-400 bg-emerald-500/15 ring-1 ring-emerald-400/35",
      compactValue: true,
    },
    {
      title: "Next Pulse",
      value: summary?.next_scheduled_check
        ? formatTimestamp(summary.next_scheduled_check)
        : "Manual / Off",
      sub: `Every ${summary?.check_interval ?? 5} min`,
      icon: CalendarClock,
      accent: "text-emerald-400 bg-emerald-500/15 ring-1 ring-emerald-400/35",
      compactValue: true,
    },
    {
      title: "System Status",
      value: summary?.scheduler_running ? "ONLINE" : "STOPPED",
      sub:
        summary?.blocked_bookings > 0
          ? `${summary.blocked_bookings} access-blocked`
          : "All systems nominal",
      icon: Activity,
      accent: summary?.scheduler_running
        ? "text-emerald-300 bg-emerald-500/20 ring-1 ring-emerald-400/50 shadow-[0_0_14px_rgba(34,197,94,0.35)]"
        : "text-rose-400 bg-rose-500/15 ring-1 ring-rose-500/40",
      compactValue: true,
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.title}
            className="doom-panel border-t-2 border-t-emerald-400/75 rounded-2xl p-4 flex items-start justify-between gap-3 transition-all hover:border-emerald-400/55 hover:shadow-[0_0_28px_rgba(34,197,94,0.18)]"
          >
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-widest text-emerald-400/80">
                {card.title}
              </p>
              <p
                className={`mt-1 font-bold text-emerald-50 doom-text-glow truncate ${
                  card.compactValue ? "text-base" : "text-2xl"
                }`}
              >
                {card.value}
              </p>
              <p className="mt-0.5 text-xs text-emerald-200/65 truncate">
                {card.sub}
              </p>
            </div>
            <div className={`p-2.5 rounded-xl shrink-0 ${card.accent}`}>
              <Icon className="w-5 h-5" />
            </div>
          </div>
        );
      })}
    </div>
  );
}
