import React from "react";

/**
 * Cinematic Doomsday control-room backdrop.
 * - When a user uploads an exact Doctor Doom trailer frame/wallpaper in Settings,
 *   renders that exact image prominently behind the glowing emerald HUD layers.
 * - Otherwise renders detailed MCU Avengers: Doomsday-inspired armored artwork
 *   featuring the segmented brushed-steel faceplate, heavy green cloak with
 *   silver medallions & chain, embossed tunic armor, and chainmail sleeves.
 */
export default function DoomsdayBackdrop({ backdropUrl = "" }) {
  return (
    <div
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
      aria-hidden="true"
    >
      {/* Base obsidian darkness + radial emerald atmospheric light */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 68% 72% at 72% 42%, rgba(16, 185, 129, 0.22) 0%, rgba(6, 40, 24, 0.42) 38%, rgba(3, 8, 6, 0.94) 76%, #020503 100%)",
        }}
      />

      {backdropUrl ? (
        <img
          src={backdropUrl}
          alt=""
          className="absolute inset-0 w-full h-full object-cover object-center opacity-70"
        />
      ) : (
        <svg
          viewBox="0 0 1400 900"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 w-full h-full opacity-85"
        >
          <defs>
            <radialGradient id="doomAura" cx="50%" cy="42%" r="48%">
              <stop offset="0%" stopColor="#4ade80" stopOpacity="0.42" />
              <stop offset="38%" stopColor="#10b981" stopOpacity="0.16" />
              <stop offset="75%" stopColor="#052e16" stopOpacity="0.06" />
              <stop offset="100%" stopColor="#020503" stopOpacity="0" />
            </radialGradient>

            <linearGradient id="cloakMain" x1="10%" y1="0%" x2="90%" y2="100%">
              <stop offset="0%" stopColor="#14532d" />
              <stop offset="38%" stopColor="#08331e" />
              <stop offset="78%" stopColor="#041a0f" />
              <stop offset="100%" stopColor="#020905" />
            </linearGradient>

            <linearGradient id="tunicGreen" x1="50%" y1="0%" x2="50%" y2="100%">
              <stop offset="0%" stopColor="#0b3b22" />
              <stop offset="55%" stopColor="#052213" />
              <stop offset="100%" stopColor="#020c07" />
            </linearGradient>

            <linearGradient id="cloakInner" x1="50%" y1="0%" x2="50%" y2="100%">
              <stop offset="0%" stopColor="#010302" />
              <stop offset="72%" stopColor="#03120a" />
              <stop offset="100%" stopColor="#072716" />
            </linearGradient>

            <linearGradient id="silverPlate" x1="15%" y1="0%" x2="85%" y2="100%">
              <stop offset="0%" stopColor="#cbd5e1" />
              <stop offset="28%" stopColor="#64748b" />
              <stop offset="68%" stopColor="#334155" />
              <stop offset="100%" stopColor="#0f172a" />
            </linearGradient>

            <linearGradient id="faceSteel" x1="25%" y1="0%" x2="75%" y2="100%">
              <stop offset="0%" stopColor="#e2e8f0" />
              <stop offset="30%" stopColor="#94a3b8" />
              <stop offset="65%" stopColor="#475569" />
              <stop offset="100%" stopColor="#1e293b" />
            </linearGradient>

            <linearGradient id="rimGreen" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#86efac" stopOpacity="0.85" />
              <stop offset="50%" stopColor="#22c55e" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#10b981" stopOpacity="0.06" />
            </linearGradient>

            <pattern id="chainmail" width="8" height="8" patternUnits="userSpaceOnUse">
              <circle cx="4" cy="4" r="2.2" fill="none" stroke="#64748b" strokeOpacity="0.35" strokeWidth="0.9" />
            </pattern>

            <filter id="neonGlow" x="-40%" y="-40%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>

            <filter id="softGlow" x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="12" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          <g transform="translate(970, 420)">
            <circle r="400" fill="url(#doomAura)" />

            {/* Subtle Doomsday tactical HUD rings */}
            <circle
              r="312"
              fill="none"
              stroke="#22c55e"
              strokeOpacity="0.16"
              strokeWidth="1.4"
              strokeDasharray="12 16 4 16"
            />
            <circle
              r="258"
              fill="none"
              stroke="#4ade80"
              strokeOpacity="0.2"
              strokeWidth="1"
              strokeDasharray="44 14 8 14"
            />

            {/* Cosmic green energy arcs */}
            <path
              d="M -285 95 C -225 -15, -140 -195, 0 -228 C 155 -258, 255 -115, 295 70"
              fill="none"
              stroke="#4ade80"
              strokeWidth="1.8"
              strokeOpacity="0.28"
              filter="url(#neonGlow)"
            />

            {/* Outer Flowing Heavy Green Cloak */}
            <path
              d="M -310 500 L -252 170 C -234 88, -172 32, -98 6 L -74 -132 C -58 -206, -28 -246, 0 -252 C 28 -246, 58 -206, 74 -132 L 98 6 C 172 32, 234 88, 252 170 L 310 500 Z"
              fill="url(#cloakMain)"
              stroke="url(#rimGreen)"
              strokeWidth="2"
            />

            {/* Cloak heavy folds */}
            <path d="M -205 500 C -190 310, -168 160, -124 44" fill="none" stroke="#166534" strokeOpacity="0.5" strokeWidth="2.5" />
            <path d="M 205 500 C 190 310, 168 160, 124 44" fill="none" stroke="#166534" strokeOpacity="0.5" strokeWidth="2.5" />

            {/* Chainmail sleeves under tunic */}
            <path d="M -230 460 L -185 115 L -115 95 L -138 460 Z" fill="url(#chainmail)" />
            <path d="M 230 460 L 185 115 L 115 95 L 138 460 Z" fill="url(#chainmail)" />

            {/* Embossed geometric green leather tunic */}
            <path
              d="M -128 500 L -116 74 L -60 22 L 60 22 L 116 74 L 128 500 Z"
              fill="url(#tunicGreen)"
              stroke="#22c55e"
              strokeOpacity="0.32"
              strokeWidth="1.5"
            />
            {/* Geometric faux-leather chest seam lines */}
            <path d="M -72 52 L -28 195 L 0 218 L 28 195 L 72 52" fill="none" stroke="#15803d" strokeOpacity="0.65" strokeWidth="2" />
            <path d="M -98 135 L 0 170 L 98 135" fill="none" stroke="#16a34a" strokeOpacity="0.38" strokeWidth="1.4" />
            {/* Segmented armored chest collar & belt buckle */}
            <path d="M -74 34 L 0 64 L 74 34 L 58 92 L 0 116 L -58 92 Z" fill="url(#silverPlate)" stroke="#94a3b8" strokeOpacity="0.45" strokeWidth="1.2" />
            <rect x="-105" y="255" width="210" height="28" rx="4" fill="#0f172a" stroke="#64748b" strokeWidth="1.4" />
            <rect x="-26" y="251" width="52" height="36" rx="4" fill="url(#silverPlate)" stroke="#cbd5e1" strokeOpacity="0.6" strokeWidth="1.3" />

            {/* Heavy Metallic Segmented Pauldrons */}
            <path
              d="M -215 118 C -200 40, -142 12, -74 28 L -98 106 C -150 98, -190 114, -215 118 Z"
              fill="url(#silverPlate)"
              stroke="#cbd5e1"
              strokeOpacity="0.48"
              strokeWidth="1.4"
            />
            <path
              d="M -195 92 C -175 48, -135 32, -88 42"
              fill="none"
              stroke="#0f172a"
              strokeWidth="2.5"
            />
            <path
              d="M 215 118 C 200 40, 142 12, 74 28 L 98 106 C 150 98, 190 114, 215 118 Z"
              fill="url(#silverPlate)"
              stroke="#cbd5e1"
              strokeOpacity="0.48"
              strokeWidth="1.4"
            />
            <path
              d="M 195 92 C 175 48, 135 32, 88 42"
              fill="none"
              stroke="#0f172a"
              strokeWidth="2.5"
            />

            {/* Signature Dual Silver Cloak Medallion Clasps & Chain */}
            <circle cx="-82" cy="52" r="15" fill="url(#silverPlate)" stroke="#e2e8f0" strokeOpacity="0.7" strokeWidth="1.5" />
            <circle cx="-82" cy="52" r="7" fill="#052e16" stroke="#4ade80" strokeWidth="1.2" />
            <circle cx="82" cy="52" r="15" fill="url(#silverPlate)" stroke="#e2e8f0" strokeOpacity="0.7" strokeWidth="1.5" />
            <circle cx="82" cy="52" r="7" fill="#052e16" stroke="#4ade80" strokeWidth="1.2" />
            <path d="M -67 52 Q 0 74 67 52" fill="none" stroke="#94a3b8" strokeWidth="2.8" strokeDasharray="5 3" />

            {/* Deep Shadowed Hood Cowl */}
            <path
              d="M 0 -228 C -45 -218, -72 -168, -76 -106 C -80 -54, -54 16, 0 28 C 54 16, 80 -54, 76 -106 C 72 -168, 45 -218, 0 -228 Z"
              fill="url(#cloakInner)"
              stroke="#22c55e"
              strokeOpacity="0.42"
              strokeWidth="1.6"
            />

            {/* Authentic Segmented Metallic Doctor Doom Faceplate */}
            <path
              d="M 0 -194 C -36 -190, -52 -156, -53 -112 C -54 -70, -40 -22, -22 -2 C -12 8, 12 8, 22 -2 C 40 -22, 54 -70, 53 -112 C 52 -156, 36 -190, 0 -194 Z"
              fill="url(#faceSteel)"
              stroke="#cbd5e1"
              strokeOpacity="0.6"
              strokeWidth="1.3"
            />
            {/* Aggressive furrowed brow seam & sharp nose bridge */}
            <path d="M -48 -136 L -14 -122 L 0 -132 L 14 -122 L 48 -136" fill="none" stroke="#0f172a" strokeWidth="3.5" />
            <path d="M 0 -132 L -7 -72 L 0 -64 L 7 -72 Z" fill="#1e293b" stroke="#cbd5e1" strokeOpacity="0.4" strokeWidth="0.9" />
            {/* Segmented cheek plate seams & rivets */}
            <path d="M -51 -94 L -26 -80 L -22 -16" fill="none" stroke="#1e293b" strokeWidth="1.6" />
            <path d="M 51 -94 L 26 -80 L 22 -16" fill="none" stroke="#1e293b" strokeWidth="1.6" />
            <circle cx="-43" cy="-102" r="2.2" fill="#e2e8f0" />
            <circle cx="43" cy="-102" r="2.2" fill="#e2e8f0" />
            <circle cx="-39" cy="-70" r="2.2" fill="#e2e8f0" />
            <circle cx="39" cy="-70" r="2.2" fill="#e2e8f0" />
            <circle cx="-28" cy="-34" r="2" fill="#cbd5e1" />
            <circle cx="28" cy="-34" r="2" fill="#cbd5e1" />

            {/* Dark shadowed eye sockets + intense glowing eyes */}
            <polygon points="-38,-122 -11,-113 -15,-103 -36,-108" fill="#020617" />
            <polygon points="38,-122 11,-113 15,-103 36,-108" fill="#020617" />
            <g filter="url(#softGlow)">
              <polygon points="-33,-117 -14,-112 -17,-107 -32,-110" fill="#4ade80" />
              <polygon points="33,-117 14,-112 17,-107 32,-110" fill="#4ade80" />
            </g>
            <polygon points="-30,-115 -16,-112 -18,-108 -29,-110" fill="#ecfdf5" />
            <polygon points="30,-115 16,-112 18,-108 29,-110" fill="#ecfdf5" />

            {/* Lower faceplate grille / jaw vents */}
            <rect x="-21" y="-44" width="42" height="27" rx="4" fill="#090d12" stroke="#64748b" strokeWidth="1.1" />
            <line x1="-13" y1="-41" x2="-13" y2="-20" stroke="#64748b" strokeWidth="2.2" />
            <line x1="-4.5" y1="-41" x2="-4.5" y2="-20" stroke="#64748b" strokeWidth="2.2" />
            <line x1="4.5" y1="-41" x2="4.5" y2="-20" stroke="#64748b" strokeWidth="2.2" />
            <line x1="13" y1="-41" x2="13" y2="-20" stroke="#64748b" strokeWidth="2.2" />

            {/* Subtle energy motes */}
            <circle cx="-225" cy="40" r="2.8" fill="#4ade80" filter="url(#neonGlow)" />
            <circle cx="235" cy="-35" r="3" fill="#4ade80" filter="url(#neonGlow)" />
            <circle cx="-180" cy="-165" r="2.4" fill="#86efac" filter="url(#neonGlow)" />
          </g>
        </svg>
      )}

      {/* Futuristic grid & shadow gradient keeping left navigation + cards crystal clear */}
      <div className="absolute inset-0 doomsday-grid-overlay opacity-65" />
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(90deg, rgba(2, 6, 4, 0.9) 0%, rgba(3, 9, 6, 0.68) 45%, rgba(3, 9, 6, 0.32) 78%, rgba(2, 6, 4, 0.6) 100%)",
        }}
      />
    </div>
  );
}
