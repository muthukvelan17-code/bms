import React from "react";

/**
 * Cinematic Doomsday control-room backdrop featuring Doctor Doom
 * standing prominently in the background with glowing emerald aura
 * and subtle futuristic HUD telemetry rings.
 */
export default function DoomsdayBackdrop() {
  return (
    <div
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
      aria-hidden="true"
    >
      {/* Base obsidian darkness + radial emerald glow behind Doctor Doom */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 68% 72% at 72% 42%, rgba(16, 185, 129, 0.2) 0%, rgba(6, 40, 24, 0.42) 38%, rgba(3, 8, 6, 0.92) 76%, #020503 100%)",
        }}
      />

      {/* Futuristic control room grid + diagonal shadow sweep */}
      <div className="absolute inset-0 doomsday-grid-overlay opacity-80" />

      {/* Prominent Doctor Doom Figure & Arcane Energy Rings (Right-Center Background) */}
      <svg
        viewBox="0 0 1400 900"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 w-full h-full opacity-80"
      >
        <defs>
          <radialGradient id="doomAura" cx="50%" cy="42%" r="48%">
            <stop offset="0%" stopColor="#4ade80" stopOpacity="0.45" />
            <stop offset="35%" stopColor="#10b981" stopOpacity="0.18" />
            <stop offset="75%" stopColor="#052e16" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#020503" stopOpacity="0" />
          </radialGradient>

          <linearGradient id="cloakMain" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#0f5132" />
            <stop offset="45%" stopColor="#062e1b" />
            <stop offset="100%" stopColor="#020a06" />
          </linearGradient>

          <linearGradient id="cloakInner" x1="50%" y1="0%" x2="50%" y2="100%">
            <stop offset="0%" stopColor="#020604" />
            <stop offset="70%" stopColor="#04170d" />
            <stop offset="100%" stopColor="#072b19" />
          </linearGradient>

          <linearGradient id="doomArmor" x1="15%" y1="0%" x2="85%" y2="100%">
            <stop offset="0%" stopColor="#64748b" />
            <stop offset="35%" stopColor="#334155" />
            <stop offset="72%" stopColor="#1e293b" />
            <stop offset="100%" stopColor="#090d12" />
          </linearGradient>

          <linearGradient id="doomMask" x1="20%" y1="0%" x2="80%" y2="100%">
            <stop offset="0%" stopColor="#94a3b8" />
            <stop offset="35%" stopColor="#475569" />
            <stop offset="70%" stopColor="#1e293b" />
            <stop offset="100%" stopColor="#0f172a" />
          </linearGradient>

          <linearGradient id="rimGreen" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#86efac" stopOpacity="0.9" />
            <stop offset="50%" stopColor="#22c55e" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#10b981" stopOpacity="0.08" />
          </linearGradient>

          <filter id="neonGlow" x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          <filter id="softGlow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="16" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Central-right energy halo centered around Doctor Doom */}
        <g transform="translate(970, 420)">
          <circle r="390" fill="url(#doomAura)" />

          {/* Futuristic Latverian Control Room HUD Rings */}
          <circle
            r="305"
            fill="none"
            stroke="#22c55e"
            strokeOpacity="0.18"
            strokeWidth="1.5"
            strokeDasharray="10 14 3 14"
          />
          <circle
            r="260"
            fill="none"
            stroke="#4ade80"
            strokeOpacity="0.25"
            strokeWidth="1.2"
            strokeDasharray="48 16 8 16"
          />
          <circle
            r="212"
            fill="none"
            stroke="#10b981"
            strokeOpacity="0.22"
            strokeWidth="1"
          />

          {/* Mystical Doom Hexagon Halo */}
          <polygon
            points="0,-245 212,-122 212,122 0,245 -212,122 -212,-122"
            fill="none"
            stroke="#22c55e"
            strokeOpacity="0.16"
            strokeWidth="1.4"
          />

          {/* Sweeping Mysterious Green Energy Arcs */}
          <path
            d="M -280 90 C -220 -10, -140 -190, 0 -225 C 150 -255, 255 -110, 290 65"
            fill="none"
            stroke="#4ade80"
            strokeWidth="2"
            strokeOpacity="0.32"
            filter="url(#neonGlow)"
          />
          <path
            d="M -230 185 C -185 45, -135 -125, 0 -175 C 125 -210, 195 -40, 245 170"
            fill="none"
            stroke="#22c55e"
            strokeWidth="1.5"
            strokeOpacity="0.26"
            filter="url(#neonGlow)"
          />

          {/* DOCTOR DOOM SILHOUETTE & ARMOR */}
          {/* Outer Flowing Hooded Cloak */}
          <path
            d="M -295 495 L -240 165 C -222 85, -162 28, -96 4 L -72 -128 C -56 -202, -26 -242, 0 -248 C 26 -242, 56 -202, 72 -128 L 96 4 C 162 28, 222 85, 240 165 L 295 495 Z"
            fill="url(#cloakMain)"
            stroke="url(#rimGreen)"
            strokeWidth="2.2"
          />

          {/* Cloak Drape Folds */}
          <path
            d="M -185 495 C -170 300, -155 155, -115 45"
            fill="none"
            stroke="#15803d"
            strokeOpacity="0.45"
            strokeWidth="2"
          />
          <path
            d="M 185 495 C 170 300, 155 155, 115 45"
            fill="none"
            stroke="#15803d"
            strokeOpacity="0.45"
            strokeWidth="2"
          />

          {/* Armored Chestplate & Tunic Core */}
          <path
            d="M -125 495 L -115 80 L -60 22 L 60 22 L 115 80 L 125 495 Z"
            fill="#041b10"
            stroke="#16a34a"
            strokeOpacity="0.35"
            strokeWidth="1.5"
          />
          <path
            d="M -92 170 L -74 35 L 0 58 L 74 35 L 92 170 L 0 215 Z"
            fill="url(#doomArmor)"
            stroke="#4ade80"
            strokeOpacity="0.42"
            strokeWidth="1.4"
          />
          {/* Glowing Green Chest Arc Core */}
          <polygon
            points="0,84 22,115 0,152 -22,115"
            fill="#10b981"
            fillOpacity="0.32"
            stroke="#4ade80"
            strokeWidth="1.5"
            filter="url(#neonGlow)"
          />

          {/* Twin Armored Shoulder Pauldrons & Cloak Clasps */}
          <path
            d="M -205 115 C -192 42, -138 14, -76 28 L -98 102 C -145 96, -182 110, -205 115 Z"
            fill="url(#doomArmor)"
            stroke="#4ade80"
            strokeOpacity="0.55"
            strokeWidth="1.5"
          />
          <path
            d="M 205 115 C 192 42, 138 14, 76 28 L 98 102 C 145 96, 182 110, 205 115 Z"
            fill="url(#doomArmor)"
            stroke="#4ade80"
            strokeOpacity="0.55"
            strokeWidth="1.5"
          />
          {/* Twin Gold/Emerald Cloak Medallion Clasps */}
          <circle cx="-78" cy="48" r="14" fill="#14532d" stroke="#4ade80" strokeWidth="2" filter="url(#neonGlow)" />
          <circle cx="78" cy="48" r="14" fill="#14532d" stroke="#4ade80" strokeWidth="2" filter="url(#neonGlow)" />
          <path d="M -64 48 Q 0 64 64 48" fill="none" stroke="#4ade80" strokeOpacity="0.55" strokeWidth="2" />

          {/* Deep Shadow Inside Hood */}
          <path
            d="M 0 -224 C -42 -214, -68 -166, -74 -106 C -78 -55, -52 14, 0 26 C 52 14, 78 -55, 74 -106 C 68 -166, 42 -214, 0 -224 Z"
            fill="url(#cloakInner)"
            stroke="#22c55e"
            strokeOpacity="0.5"
            strokeWidth="1.6"
          />

          {/* Iconic Brushed-Steel Doctor Doom Faceplate Mask */}
          <path
            d="M 0 -192 C -34 -188, -50 -158, -52 -112 C -53 -74, -40 -26, -24 -6 C -14 7, 14 7, 24 -6 C 40 -26, 53 -74, 52 -112 C 50 -158, 34 -188, 0 -192 Z"
            fill="url(#doomMask)"
            stroke="#94a3b8"
            strokeOpacity="0.65"
            strokeWidth="1.4"
          />
          {/* Sculpted Brow & Cheek Armor Plates */}
          <path
            d="M -46 -136 L -12 -124 L 0 -132 L 12 -124 L 46 -136"
            fill="none"
            stroke="#0f172a"
            strokeWidth="3.5"
          />
          <path
            d="M -44 -134 L -11 -123 L 0 -130 L 11 -123 L 44 -134"
            fill="none"
            stroke="#4ade80"
            strokeOpacity="0.35"
            strokeWidth="1"
          />
          {/* Cheek Rivets */}
          <circle cx="-41" cy="-98" r="2.2" fill="#94a3b8" />
          <circle cx="41" cy="-98" r="2.2" fill="#94a3b8" />
          <circle cx="-36" cy="-70" r="2.2" fill="#94a3b8" />
          <circle cx="36" cy="-70" r="2.2" fill="#94a3b8" />

          {/* Vertical Metal Grille Mouth Vent */}
          <rect x="-20" y="-44" width="40" height="26" rx="5" fill="#090d12" stroke="#475569" strokeWidth="1" />
          <line x1="-12" y1="-42" x2="-12" y2="-20" stroke="#475569" strokeWidth="2" />
          <line x1="-4" y1="-42" x2="-4" y2="-20" stroke="#475569" strokeWidth="2" />
          <line x1="4" y1="-42" x2="4" y2="-20" stroke="#475569" strokeWidth="2" />
          <line x1="12" y1="-42" x2="12" y2="-20" stroke="#475569" strokeWidth="2" />

          {/* Piercing Neon-Green Glowing Eyes */}
          <g filter="url(#softGlow)">
            <polygon points="-34,-118 -12,-112 -16,-106 -33,-110" fill="#4ade80" />
            <polygon points="34,-118 12,-112 16,-106 33,-110" fill="#4ade80" />
          </g>
          <polygon points="-32,-117 -14,-112 -17,-107 -31,-111" fill="#dcfce7" />
          <polygon points="32,-117 14,-112 17,-107 31,-111" fill="#dcfce7" />

          {/* Floating Energy Motes Around Gauntlets & Cape */}
          <circle cx="-210" cy="40" r="3" fill="#4ade80" filter="url(#neonGlow)" />
          <circle cx="230" cy="-35" r="3.5" fill="#4ade80" filter="url(#neonGlow)" />
          <circle cx="-175" cy="-165" r="2.5" fill="#86efac" filter="url(#neonGlow)" />
          <circle cx="190" cy="140" r="2.5" fill="#22c55e" filter="url(#neonGlow)" />
          <circle cx="0" cy="-285" r="3" fill="#4ade80" filter="url(#neonGlow)" />
        </g>
      </svg>

      {/* Left-side & edge shadow gradient so left sidebar & text stay ultra-legible */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(90deg, rgba(2, 6, 4, 0.92) 0%, rgba(3, 9, 6, 0.72) 44%, rgba(3, 9, 6, 0.35) 78%, rgba(2, 6, 4, 0.65) 100%)",
        }}
      />
    </div>
  );
}
