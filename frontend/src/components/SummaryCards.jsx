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
      sub: `${summary?.active_monitoring ?? 0} active monitors`,
      icon: Film,
      cardGradient:
        "from-blue-500/15 via-indigo-500/10 to-violet-500/20 border-blue-300/60 dark:border-blue-500/35",
      topBar: "from-blue-500 via-indigo-500 to-violet-500",
      iconBg: "bg-gradient-to-br from-blue-500 to-violet-600 text-white shadow-blue-500/35",
      valueColor: "text-blue-700 dark:text-cyan-300",
    },
    {
      title: "Bookings Open",
      value: summary?.available_bookings ?? 0,
      sub: "Live & ready to book",
      icon: CheckCircle2,
      cardGradient:
        "from-emerald-500/15 via-green-500/10 to-teal-500/20 border-emerald-300/60 dark:border-emerald-500/35",
      topBar: "from-emerald-400 via-green-500 to-teal-500",
      iconBg: "bg-gradient-to-br from-emerald-400 to-green-600 text-white shadow-emerald-500/35",
      valueColor: "text-emerald-700 dark:text-emerald-300",
    },
    {
      title: "Not Yet Open",
      value: summary?.closed_bookings ?? 0,
      sub: "Waiting for release",
      icon: Lock,
      cardGradient:
        "from-orange-500/15 via-rose-500/10 to-amber-500/20 border-orange-300/60 dark:border-orange-500/35",
      topBar: "from-rose-500 via-orange-500 to-amber-400",
      iconBg: "bg-gradient-to-br from-orange-500 to-rose-600 text-white shadow-orange-500/35",
      valueColor: "text-orange-700 dark:text-orange-300",
    },
    {
      title: "Last Checked",
      value: summary?.last_checked ? formatTimestamp(summary.last_checked) : "Never",
      sub: "Latest automated scan",
      icon: Clock,
      cardGradient:
        "from-purple-500/15 via-fuchsia-500/10 to-pink-500/20 border-purple-300/60 dark:border-purple-500/35",
      topBar: "from-purple-500 via-fuchsia-500 to-pink-500",
      iconBg: "bg-gradient-to-br from-purple-500 to-fuchsia-600 text-white shadow-purple-500/35",
      valueColor: "text-purple-800 dark:text-fuchsia-300",
      compactValue: true,
    },
    {
      title: "Next Scheduled",
      value: summary?.next_scheduled_check
        ? formatTimestamp(summary.next_scheduled_check)
        : "Manual / Off",
      sub: `Interval: ${summary?.check_interval ?? 5} min`,
      icon: CalendarClock,
      cardGradient:
        "from-yellow-400/20 via-amber-500/10 to-orange-500/20 border-amber-300/70 dark:border-amber-500/35",
      topBar: "from-yellow-400 via-amber-500 to-orange-500",
      iconBg: "bg-gradient-to-br from-amber-400 to-orange-500 text-indigo-950 shadow-amber-500/35",
      valueColor: "text-amber-800 dark:text-yellow-300",
      compactValue: true,
    },
    {
      title: "Monitoring Status",
      value: summary?.scheduler_running ? "Running" : "Stopped",
      sub:
        summary?.blocked_bookings > 0
          ? `${summary.blocked_bookings} access-blocked`
          : "All channels healthy",
      icon: Activity,
      cardGradient:
        "from-cyan-500/15 via-teal-500/10 to-blue-500/20 border-cyan-300/60 dark:border-cyan-500/35",
      topBar: "from-cyan-400 via-teal-400 to-blue-500",
      iconBg: "bg-gradient-to-br from-cyan-400 to-blue-600 text-white shadow-cyan-500/35",
      valueColor: "text-cyan-800 dark:text-cyan-300",
      compactValue: true,
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
      {cards.map((card, idx) => {
        const Icon = card.icon;
        return (
          <div
            key={card.title}
            style={{ animationDelay: `${idx * 50}ms` }}
            className={`animate-fadeSlideUp relative overflow-hidden rounded-2xl bg-gradient-to-br ${card.cardGradient} bg-white/85 dark:bg-[#221449]/85 backdrop-blur-xl border p-4 shadow-md hover:-translate-y-1 hover:shadow-xl transition-all duration-300`}
          >
            <div
              className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${card.topBar}`}
            />
            <div className="flex items-start justify-between gap-3 pt-1">
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-wider text-purple-900/70 dark:text-purple-200/75">
                  {card.title}
                </p>
                <p
                  className={`mt-1.5 font-extrabold truncate ${card.valueColor} ${
                    card.compactValue ? "text-base" : "text-3xl"
                  }`}
                >
                  {card.value}
                </p>
                <p className="mt-1 text-xs font-medium text-indigo-900/70 dark:text-purple-200/75 truncate">
                  {card.sub}
                </p>
              </div>
              <div className={`p-3 rounded-2xl shrink-0 shadow-lg ${card.iconBg}`}>
                <Icon className="w-5 h-5" />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
