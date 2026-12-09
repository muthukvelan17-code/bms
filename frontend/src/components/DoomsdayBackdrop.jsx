import React, { useState } from "react";

/**
 * Crystal-clear, unblurred Doomsday control-room backdrop.
 * Renders Doctor Doom sharply at full clarity with crisp glossy sheen
 * and subtle dark contrast so UI text stays legible without clouding the image.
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
          className="absolute inset-0 w-full h-full object-cover object-[50%_18%] opacity-100 contrast-110 saturate-115"
        />
      )}

      {/* Subtle glossy rim & edge shadow without blurring or muting Doctor Doom */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 68% 68% at 50% 34%, rgba(34, 197, 94, 0.06) 0%, rgba(1, 6, 3, 0.16) 62%, rgba(1, 4, 2, 0.62) 100%)",
        }}
      />
    </div>
  );
}
