import React, { useState } from "react";

/**
 * High-contrast, glossy Doomsday control-room backdrop.
 * Highlights Doctor Doom with glowing emerald eye flare, intense shadows,
 * glossy dark contrast, and luminous neon-green energy lighting.
 */
export default function DoomsdayBackdrop({ backdropUrl = "" }) {
  const [imgFailed, setImgFailed] = useState(false);
  const activeSrc = backdropUrl || "/doomsday-trailer.jpg";

  return (
    <div
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
      aria-hidden="true"
    >
      {/* Crushed obsidian black base */}
      <div className="absolute inset-0 bg-[#010402]" />

      {/* Glossy, high-contrast enhanced Doctor Doom backdrop */}
      {!imgFailed && (
        <img
          src={activeSrc}
          alt=""
          onError={() => setImgFailed(true)}
          className="absolute inset-0 w-full h-full object-cover object-[50%_18%] opacity-90 contrast-110 saturate-115"
        />
      )}

      {/* Bright green core aura + deep dramatic shadow vignette */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 58% 60% at 50% 34%, rgba(34, 197, 94, 0.14) 0%, rgba(2, 16, 9, 0.28) 54%, rgba(1, 4, 2, 0.82) 100%)",
        }}
      />

      {/* Glossy diagonal sheen & futuristic HUD grid */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(125deg, rgba(134, 239, 172, 0.06) 0%, transparent 32%, transparent 70%, rgba(16, 185, 129, 0.07) 100%)",
        }}
      />
      <div className="absolute inset-0 doomsday-grid-overlay opacity-45" />

      {/* Left sidebar legibility shadow without dimming center Doctor Doom */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(90deg, rgba(1, 5, 3, 0.88) 0%, rgba(2, 7, 4, 0.42) 28%, rgba(2, 6, 4, 0.08) 55%, rgba(1, 5, 3, 0.48) 100%)",
        }}
      />
    </div>
  );
}
