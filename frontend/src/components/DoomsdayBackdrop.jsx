import React, { useEffect, useRef, useState } from "react";

/**
 * Generates an organic multi-branched lightning tree using midpoint displacement.
 */
function createBoltSegments(x1, y1, x2, y2, displace, depth = 0) {
  if (depth >= 5 || displace < 4) {
    return [{ x1, y1, x2, y2, depth }];
  }
  const mx = (x1 + x2) * 0.5 + (Math.random() - 0.5) * displace;
  const my = (y1 + y2) * 0.5 + (Math.random() - 0.5) * displace * 0.65;
  const segs = [
    ...createBoltSegments(x1, y1, mx, my, displace * 0.55, depth + 1),
    ...createBoltSegments(mx, my, x2, y2, displace * 0.55, depth + 1),
  ];
  return segs;
}

function buildLightningStrike(width, height) {
  // Choose stormy sky zones flanking Doctor Doom & around both Sentinels
  const corridor = Math.random();
  let startX;
  let endX;
  if (corridor < 0.42) {
    // Left storm corridor between Left Sentinel and Doctor Doom
    startX = width * (0.14 + Math.random() * 0.19);
    endX = startX + width * ((Math.random() - 0.5) * 0.14);
  } else if (corridor < 0.86) {
    // Right storm corridor behind Doctor Doom & Right Sentinel
    startX = width * (0.56 + Math.random() * 0.24);
    endX = startX + width * ((Math.random() - 0.48) * 0.16);
  } else {
    // High dramatic sky fork across top edge
    startX = width * (0.22 + Math.random() * 0.55);
    endX = startX + width * ((Math.random() - 0.5) * 0.26);
  }

  const startY = -height * 0.02;
  const endY = height * (0.32 + Math.random() * 0.34);
  const mainSegs = createBoltSegments(
    startX,
    startY,
    endX,
    endY,
    Math.min(width, height) * 0.16,
    0
  );

  // Add 2-4 thinner branching offshoots from midpoints of the main bolt
  const branches = [];
  const branchCount = 2 + Math.floor(Math.random() * 3);
  for (let i = 0; i < branchCount; i++) {
    const anchor = mainSegs[Math.floor((0.15 + Math.random() * 0.65) * mainSegs.length)];
    if (!anchor) continue;
    const bEndX = anchor.x1 + (Math.random() - 0.5) * width * 0.18;
    const bEndY = anchor.y1 + height * (0.10 + Math.random() * 0.18);
    branches.push(
      createBoltSegments(
        anchor.x1,
        anchor.y1,
        bEndX,
        bEndY,
        Math.min(width, height) * 0.08,
        1
      )
    );
  }

  return {
    mainSegs,
    branches,
    flashX: startX,
    flashY: startY + height * 0.14,
    createdAt: performance.now(),
    duration: 280 + Math.random() * 240,
    doublePulse: Math.random() < 0.72,
  };
}

/**
 * Epic Doomsday Control Room Backdrop:
 * - Darker, glossy high-contrast Doctor Doom & Dual Sentinels frame
 * - Live continuous neon-green lightning storm flashing behind the Sentinels
 * - Sheet-lightning sky illumination & glossy green reflections with zero blur
 */
export default function DoomsdayBackdrop({ backdropUrl = "" }) {
  const [imgFailed, setImgFailed] = useState(false);
  const canvasRef = useRef(null);
  const activeSrc = backdropUrl || "/doomsday-trailer.jpg";

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;

    let animId = 0;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener("resize", handleResize);

    const strikes = [];
    let nextStrikeAt = performance.now() + 120;
    let ambientPulsePhase = 0;

    const drawSegments = (segs, coreWidth, glowWidth, alpha) => {
      if (!segs.length || alpha <= 0.01) return;

      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      // Wide outer green plasma glow
      ctx.strokeStyle = `rgba(34, 197, 94, ${(alpha * 0.42).toFixed(3)})`;
      ctx.lineWidth = glowWidth;
      ctx.shadowColor = "#22c55e";
      ctx.shadowBlur = 22;
      ctx.beginPath();
      for (const s of segs) {
        ctx.moveTo(s.x1, s.y1);
        ctx.lineTo(s.x2, s.y2);
      }
      ctx.stroke();

      // Electric neon-green mid stroke
      ctx.strokeStyle = `rgba(74, 222, 128, ${(alpha * 0.92).toFixed(3)})`;
      ctx.lineWidth = Math.max(1.5, coreWidth * 2.2);
      ctx.shadowColor = "#4ade80";
      ctx.shadowBlur = 10;
      ctx.stroke();

      // Blinding white-mint inner core
      ctx.strokeStyle = `rgba(236, 253, 245, ${Math.min(1, alpha * 1.05).toFixed(3)})`;
      ctx.lineWidth = coreWidth;
      ctx.shadowBlur = 0;
      ctx.stroke();

      ctx.restore();
    };

    const renderFrame = (now) => {
      ctx.clearRect(0, 0, width, height);

      // Trigger continuous storm strikes every 0.75s - 1.85s
      if (now >= nextStrikeAt) {
        strikes.push(buildLightningStrike(width, height));
        // Occasional twin-bolt storm surge
        if (Math.random() < 0.35) {
          strikes.push(buildLightningStrike(width, height));
        }
        nextStrikeAt = now + 750 + Math.random() * 1100;
      }

      // Subtle breathing emerald storm shimmer across clouds
      ambientPulsePhase += 0.02;
      const ambientAlpha = 0.04 + Math.sin(ambientPulsePhase) * 0.025;
      const ambGrad = ctx.createRadialGradient(
        width * 0.52,
        height * 0.20,
        10,
        width * 0.52,
        height * 0.25,
        width * 0.55
      );
      ambGrad.addColorStop(0, `rgba(34, 197, 94, ${ambientAlpha.toFixed(3)})`);
      ambGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = ambGrad;
      ctx.fillRect(0, 0, width, height);

      // Render active lightning strikes + cloud sheet-lightning flashes
      for (let i = strikes.length - 1; i >= 0; i--) {
        const strike = strikes[i];
        const elapsed = now - strike.createdAt;
        if (elapsed >= strike.duration) {
          strikes.splice(i, 1);
          continue;
        }

        const progress = elapsed / strike.duration;
        let intensity = 1 - progress;
        if (strike.doublePulse) {
          // Real lightning double-flicker profile
          if (progress < 0.22) intensity = 1.0;
          else if (progress < 0.36) intensity = 0.28;
          else if (progress < 0.55) intensity = 0.92;
          else intensity = Math.max(0, (1 - progress) / 0.45);
        } else {
          intensity = Math.pow(1 - progress, 1.35);
        }

        // Dramatic green sky cloud flash & Sentinel edge rim flash
        const cloudFlash = ctx.createRadialGradient(
          strike.flashX,
          strike.flashY,
          12,
          strike.flashX,
          strike.flashY,
          width * 0.42
        );
        cloudFlash.addColorStop(
          0,
          `rgba(134, 239, 172, ${(intensity * 0.34).toFixed(3)})`
        );
        cloudFlash.addColorStop(
          0.35,
          `rgba(34, 197, 94, ${(intensity * 0.16).toFixed(3)})`
        );
        cloudFlash.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = cloudFlash;
        ctx.fillRect(0, 0, width, height);

        // Main bolt + branching storm forks
        drawSegments(strike.mainSegs, 1.8, 11, intensity);
        for (const branch of strike.branches) {
          drawSegments(branch, 0.95, 6, intensity * 0.72);
        }
      }

      animId = requestAnimationFrame(renderFrame);
    };

    animId = requestAnimationFrame(renderFrame);
    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener("resize", handleResize);
    };
  }, []);

  return (
    <div
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
      aria-hidden="true"
    >
      <div className="absolute inset-0 bg-[#010302]" />

      {/* Darker glossy base frame preserving both Sentinels & Doctor Doom */}
      {!imgFailed && (
        <img
          src={activeSrc}
          alt=""
          onError={() => setImgFailed(true)}
          className="absolute inset-0 w-full h-full object-cover object-[50%_4%] opacity-100 contrast-115 saturate-115 brightness-100"
        />
      )}

      {/* Continuous dynamic neon-green storm lightning canvas */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full mix-blend-screen"
      />

      {/* Glossy diagonal cinematic lighting sheen + dark edge vignette */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 76% 74% at 48% 36%, rgba(34, 197, 94, 0.05) 0%, rgba(1, 5, 3, 0.20) 68%, rgba(1, 3, 2, 0.56) 100%)",
        }}
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(125deg, rgba(167, 243, 208, 0.05) 0%, transparent 34%, transparent 68%, rgba(16, 185, 129, 0.08) 100%)",
        }}
      />
    </div>
  );
}
