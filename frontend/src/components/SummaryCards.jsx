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
      title: "Total Monitored",
      value: summary?.total_movies ?? 0,
      sub: `${summary?.active_monitoring ?? 0} active`,
      icon: Film,
      accent: "text-amber-300 bg-amber-400/15 ring-1 ring-amber-400/45 shadow-[0_0_12px_rgba(251,191,36,0.22)]",
    },
    {
      title: "Bookings Open",
      value: summary?.available_bookings ?? 0,
      sub: "Ready to book",
      icon: CheckCircle2,
      accent: "text-emerald-300 bg-emerald-500/15 ring-1 ring-emerald-400/50 shadow-[0_0_12px_rgba(34,197,94,0.25)]",
    },
    {
      title: "Not Yet Open",
      value: summary?.closed_bookings ?? 0,
      sub: "Closed / No shows",
      icon: Lock,
      accent: "text-rose-300 bg-rose-500/15 ring-1 ring-rose-500/35",
    },
    {
      title: "Last Checked",
      value: summary?.last_checked ? formatTimestamp(summary.last_checked) : "Never",
      sub: "Most recent scan",
      icon: Clock,
      accent: "text-amber-300 bg-amber-400/15 ring-1 ring-amber-400/40",
      compactValue: true,
    },
    {
      title: "Next Scheduled",
      value: summary?.next_scheduled_check
        ? formatTimestamp(summary.next_scheduled_check)
        : "Manual / Off",
      sub: `Every ${summary?.check_interval ?? 5} min`,
      icon: CalendarClock,
      accent: "text-amber-300 bg-amber-400/15 ring-1 ring-amber-400/40",
      compactValue: true,
    },
    {
      title: "Monitoring Status",
      value: summary?.scheduler_running ? "Running" : "Stopped",
      sub:
        summary?.blocked_bookings > 0
          ? `${summary.blocked_bookings} access-blocked`
          : "All systems normal",
      icon: Activity,
      accent: summary?.scheduler_running
        ? "text-amber-200 bg-amber-400/20 ring-1 ring-amber-300/60 shadow-[0_0_14px_rgba(251,191,36,0.35)]"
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
            className="gold-panel border-t-2 border-t-amber-400/85 rounded-2xl p-4 flex items-start justify-between gap-3 transition-all hover:border-amber-300/75"
          >
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-widest text-amber-300/85">
                {card.title}
              </p>
              <p
                className={`mt-1 font-bold text-amber-50 gold-text-glow truncate ${
                  card.compactValue ? "text-base" : "text-2xl"
                }`}
              >
                {card.value}
              </p>
              <p className="mt-0.5 text-xs text-amber-100/75 truncate">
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
