import React from "react";

const STATUS_STYLES = {
  BOOKING_OPEN: {
    label: "BOOKING OPEN",
    classes:
      "bg-emerald-500/20 text-emerald-300 border-emerald-400/60 shadow-[0_0_10px_rgba(34,197,94,0.28)]",
    dot: "bg-emerald-400 shadow-[0_0_6px_#4ade80]",
  },
  BOOKING_CLOSED: {
    label: "BOOKING CLOSED",
    classes:
      "bg-rose-950/75 text-rose-300 border-rose-500/45",
    dot: "bg-rose-400",
  },
  NO_SHOWS_AVAILABLE: {
    label: "NO SHOWS",
    classes:
      "bg-rose-950/75 text-rose-300 border-rose-500/45",
    dot: "bg-rose-400",
  },
  ACCESS_BLOCKED: {
    label: "ACCESS BLOCKED",
    classes:
      "bg-amber-950/80 text-amber-300 border-amber-400/50",
    dot: "bg-amber-400",
  },
  UNKNOWN: {
    label: "UNKNOWN",
    classes:
      "bg-slate-900/80 text-slate-300 border-slate-600/60",
    dot: "bg-slate-400",
  },
};

export default function StatusBadge({ status }) {
  const config = STATUS_STYLES[status] || STATUS_STYLES.UNKNOWN;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wide border whitespace-nowrap ${config.classes}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${config.dot}`} />
      {config.label}
    </span>
  );
}
