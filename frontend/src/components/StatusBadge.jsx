import React from "react";

const STATUS_STYLES = {
  BOOKING_OPEN: {
    label: "BOOKING OPEN",
    classes:
      "bg-gradient-to-r from-emerald-500 via-green-500 to-teal-500 text-white border-emerald-400/50 shadow-md shadow-emerald-500/30",
    dot: "bg-lime-200 animate-pulse",
  },
  BOOKING_CLOSED: {
    label: "BOOKING CLOSED",
    classes:
      "bg-gradient-to-r from-rose-500 via-orange-500 to-amber-500 text-white border-rose-400/50 shadow-md shadow-orange-500/25",
    dot: "bg-yellow-100",
  },
  NO_SHOWS_AVAILABLE: {
    label: "NO SHOWS",
    classes:
      "bg-gradient-to-r from-orange-500 to-amber-500 text-white border-orange-400/50 shadow-md shadow-orange-500/25",
    dot: "bg-yellow-100",
  },
  ACCESS_BLOCKED: {
    label: "ACCESS BLOCKED",
    classes:
      "bg-gradient-to-r from-amber-400 via-yellow-400 to-orange-400 text-indigo-950 border-amber-300 shadow-md shadow-amber-400/30",
    dot: "bg-orange-700",
  },
  UNKNOWN: {
    label: "UNKNOWN",
    classes:
      "bg-gradient-to-r from-violet-500/20 via-purple-500/20 to-blue-500/20 text-purple-800 dark:text-purple-200 border-purple-400/40",
    dot: "bg-purple-500",
  },
};

export default function StatusBadge({ status }) {
  const config = STATUS_STYLES[status] || STATUS_STYLES.UNKNOWN;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold tracking-wide border whitespace-nowrap transition-transform duration-200 hover:scale-105 ${config.classes}`}
    >
      <span className={`w-2 h-2 rounded-full ${config.dot}`} />
      {config.label}
    </span>
  );
}
