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
      accent: "text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/50",
    },
    {
      title: "Bookings Open",
      value: summary?.available_bookings ?? 0,
      sub: "Ready to book",
      icon: CheckCircle2,
      accent: "text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50",
    },
    {
      title: "Not Yet Open",
      value: summary?.closed_bookings ?? 0,
      sub: "Closed / No shows",
      icon: Lock,
      accent: "text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/50",
    },
    {
      title: "Last Checked",
      value: summary?.last_checked ? formatTimestamp(summary.last_checked) : "Never",
      sub: "Most recent scan",
      icon: Clock,
      accent: "text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800",
      compactValue: true,
    },
    {
      title: "Next Scheduled",
      value: summary?.next_scheduled_check
        ? formatTimestamp(summary.next_scheduled_check)
        : "Manual / Off",
      sub: `Every ${summary?.check_interval ?? 5} min`,
      icon: CalendarClock,
      accent: "text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/50",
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
        ? "text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50"
        : "text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800",
      compactValue: true,
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.title}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm flex items-start justify-between gap-3"
          >
            <div className="min-w-0">
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {card.title}
              </p>
              <p
                className={`mt-1.5 font-bold text-slate-900 dark:text-white truncate ${
                  card.compactValue ? "text-base" : "text-2xl"
                }`}
              >
                {card.value}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate">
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
