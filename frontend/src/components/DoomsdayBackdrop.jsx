import React, { useState } from "react";

/**
 * Unblurred, full-scene Doomsday control-room backdrop.
 * Uses object-[50%_4%] with no horizontal zoom/shift so BOTH massive Sentinels
 * (left & right) and Doctor Doom in the center remain completely visible and
 * intimidating across the entire dashboard.
 */
export default function DoomsdayBackdrop({ backdropUrl = "" }) {
  const [imgFailed, setImgFailed] = useState(false);
  const activeSrc = backdropUrl || "/doomsday-trailer.jpg";

  return (
    <div
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
      aria-hidden="true"
    >
      <div className="absolute inset-0 bg-[#010402]" />

      {!imgFailed && (
        <img
          src={activeSrc}
          alt=""
          onError={() => setImgFailed(true)}
          className="absolute inset-0 w-full h-full object-cover object-[50%_4%] opacity-100 contrast-105 saturate-110"
        />
      )}

      {/* Subtle cinematic vignette preserving bright glowing Sentinels and Doom */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 75% 75% at 48% 36%, rgba(34, 197, 94, 0.05) 0%, rgba(1, 6, 3, 0.14) 68%, rgba(1, 4, 2, 0.42) 100%)",
        }}
      />

      {/* Light edge shading for sidebar readability while keeping Left Sentinel prominent */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(90deg, rgba(1, 5, 3, 0.34) 0%, rgba(1, 6, 3, 0.14) 24%, rgba(1, 6, 3, 0.04) 55%, rgba(1, 5, 3, 0.22) 100%)",
        }}
      />
    </div>
  );
}
