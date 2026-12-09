import React, { useState } from "react";

/**
 * Cinematic Doomsday control-room backdrop.
 * Defaults to the exact Doctor Doom trailer frame (/doomsday-trailer.jpg),
 * with support for custom uploaded trailer backdrops via Settings and
 * glowing neon-green Doomsday energy overlays.
 */
export default function DoomsdayBackdrop({ backdropUrl = "" }) {
  const [imgFailed, setImgFailed] = useState(false);
  const activeSrc = backdropUrl || "/doomsday-trailer.jpg";

  return (
    <div
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
      aria-hidden="true"
    >
      {/* Base obsidian darkness */}
      <div className="absolute inset-0 bg-[#020604]" />

      {/* Exact Doctor Doom trailer visual */}
      {!imgFailed && (
        <img
          src={activeSrc}
          alt=""
          onError={() => setImgFailed(true)}
          className="absolute inset-0 w-full h-full object-cover object-[50%_20%] opacity-80"
        />
      )}

      {/* Mysterious glowing neon-green energy & futuristic control-room aura */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 65% 65% at 50% 35%, rgba(34, 197, 94, 0.16) 0%, rgba(5, 28, 16, 0.45) 55%, rgba(2, 6, 4, 0.85) 100%)",
        }}
      />

      {/* Futuristic grid overlay */}
      <div className="absolute inset-0 doomsday-grid-overlay opacity-55" />

      {/* Left sidebar legibility vignette without obscuring central Doctor Doom */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(90deg, rgba(2, 6, 4, 0.88) 0%, rgba(2, 8, 5, 0.42) 32%, rgba(2, 8, 5, 0.18) 65%, rgba(2, 6, 4, 0.52) 100%)",
        }}
      />
    </div>
  );
}
