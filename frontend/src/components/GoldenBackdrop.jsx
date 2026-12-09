import React, { useEffect, useRef, useState } from "react";

function createGoldenBolt(x1, y1, x2, y2, displace, depth = 0) {
  if (depth >= 4 || displace < 4) {
    return [{ x1, y1, x2, y2 }];
  }
  const mx = (x1 + x2) * 0.5 + (Math.random() - 0.5) * displace;
  const my = (y1 + y2) * 0.5 + (Math.random() - 0.5) * displace * 0.68;
  return [
    ...createGoldenBolt(x1, y1, mx, my, displace * 0.56, depth + 1),
    ...createGoldenBolt(mx, my, x2, y2, displace * 0.56, depth + 1),
  ];
}

function buildMultiBranchStrike(width, height) {
  const zones = [0.06, 0.22, 0.42, 0.62, 0.80, 0.94];
  const baseZone = zones[Math.floor(Math.random() * zones.length)];
  const startX =
    width * Math.max(0.02, Math.min(0.98, baseZone + (Math.random() - 0.5) * 0.12));
  const endX = startX + (Math.random() - 0.5) * width * 0.24;
  const fromBottom = Math.random() < 0.28;
  const startY = fromBottom ? height * 1.02 : -height * 0.02;
  const endY = fromBottom
    ? height * (0.48 + Math.random() * 0.30)
    : height * (0.34 + Math.random() * 0.48);

  const mainSegs = createGoldenBolt(
    startX,
    startY,
    endX,
    endY,
    Math.min(width, height) * 0.16
  );

  const branches = [];
  const branchCount = 2 + Math.floor(Math.random() * 3);
  for (let i = 0; i < branchCount; i++) {
    const anchor =
      mainSegs[Math.floor((0.15 + Math.random() * 0.65) * mainSegs.length)];
    if (!anchor) continue;
    const bEndX = anchor.x1 + (Math.random() - 0.5) * width * 0.20;
    const bEndY = anchor.y1 + (fromBottom ? -1 : 1) * height * (0.10 + Math.random() * 0.20);
    branches.push(
      createGoldenBolt(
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
    flashY: fromBottom ? height * 0.82 : height * 0.16,
    createdAt: performance.now(),
    duration: 300 + Math.random() * 260,
    doublePulse: Math.random() < 0.78,
  };
}

/**
 * Dramatic Dark-Contrast & Blazing Golden Lighting Engine:
 * - Pitch-black dramatic contrast framing the glowing golden hero
 * - Intense corner & perimeter golden light nodes across all 4 corners
 * - Continuous multi-branch golden lightning storm, flashes, sweeping light streaks,
 *   and 160+ sparkling golden particles & 4-point star flares across the whole display.
 */
export default function GoldenBackdrop({ backdropUrl = "" }) {
  const [imgFailed, setImgFailed] = useState(false);
  const canvasRef = useRef(null);
  const activeSrc = backdropUrl || "/golden-backdrop.jpg";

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

    // 140 blazing golden embers + 28 crisp 4-point diamond sparkle flares
    const embers = Array.from({ length: 140 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vy: -(0.35 + Math.random() * 0.9),
      vx: (Math.random() - 0.5) * 0.55,
      radius: 1.0 + Math.random() * 2.8,
      alpha: 0.45 + Math.random() * 0.55,
      twinkle: Math.random() * Math.PI * 2,
      twinkleSpeed: 0.04 + Math.random() * 0.07,
    }));

    const sparkles = Array.from({ length: 28 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vy: -(0.2 + Math.random() * 0.4),
      vx: (Math.random() - 0.5) * 0.25,
      size: 6 + Math.random() * 12,
      phase: Math.random() * Math.PI * 2,
      speed: 0.045 + Math.random() * 0.055,
    }));

    // 6 vivid moving diagonal golden light beams spanning the entire screen
    const streaks = [
      { baseX: 0.08, width: 0.16, speed: 0.00028, phase: 0.0, alpha: 0.18 },
      { baseX: 0.26, width: 0.14, speed: 0.00022, phase: 1.1, alpha: 0.15 },
      { baseX: 0.46, width: 0.18, speed: 0.00018, phase: 2.3, alpha: 0.17 },
      { baseX: 0.65, width: 0.20, speed: 0.00025, phase: 3.5, alpha: 0.19 },
      { baseX: 0.82, width: 0.16, speed: 0.00020, phase: 4.7, alpha: 0.16 },
      { baseX: 0.94, width: 0.14, speed: 0.00030, phase: 5.6, alpha: 0.17 },
    ];

    // Intense pulsing golden light sources across ALL corners & edges
    const glowNodes = [
      { rx: 0.03, ry: 0.05, rad: 0.44, speed: 0.0018, phase: 0.0, maxA: 0.36 }, // Top-left
      { rx: 0.97, ry: 0.05, rad: 0.44, speed: 0.0015, phase: 1.4, maxA: 0.34 }, // Top-right
      { rx: 0.03, ry: 0.95, rad: 0.44, speed: 0.0019, phase: 2.9, maxA: 0.36 }, // Bottom-left
      { rx: 0.97, ry: 0.95, rad: 0.44, speed: 0.0016, phase: 4.3, maxA: 0.34 }, // Bottom-right
      { rx: 0.50, ry: 0.02, rad: 0.50, speed: 0.0013, phase: 2.0, maxA: 0.28 }, // Top-center
      { rx: 0.50, ry: 0.98, rad: 0.50, speed: 0.0017, phase: 5.1, maxA: 0.28 }, // Bottom-center
      { rx: 0.14, ry: 0.50, rad: 0.40, speed: 0.0020, phase: 0.7, maxA: 0.26 }, // Left sidebar edge
      { rx: 0.96, ry: 0.50, rad: 0.40, speed: 0.0014, phase: 3.8, maxA: 0.26 }, // Right edge
    ];

    const bolts = [];
    let nextBoltAt = performance.now() + 80;

    const drawBoltGroup = (segs, coreWidth, glowWidth, alpha) => {
      if (!segs.length || alpha <= 0.01) return;
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      ctx.strokeStyle = `rgba(245, 158, 11, ${(alpha * 0.65).toFixed(3)})`;
      ctx.lineWidth = glowWidth;
      ctx.shadowColor = "#fbbf24";
      ctx.shadowBlur = 28;
      ctx.beginPath();
      for (const s of segs) {
        ctx.moveTo(s.x1, s.y1);
        ctx.lineTo(s.x2, s.y2);
      }
      ctx.stroke();

      ctx.strokeStyle = `rgba(253, 224, 71, ${(alpha * 0.96).toFixed(3)})`;
      ctx.lineWidth = Math.max(1.8, coreWidth * 2.1);
      ctx.shadowColor = "#fde047";
      ctx.shadowBlur = 14;
      ctx.stroke();

      ctx.strokeStyle = `rgba(255, 255, 255, ${Math.min(1, alpha * 1.1).toFixed(3)})`;
      ctx.lineWidth = coreWidth;
      ctx.shadowBlur = 0;
      ctx.stroke();
      ctx.restore();
    };

    const render = (now) => {
      ctx.clearRect(0, 0, width, height);

      // 1. Intense golden corner & perimeter glow pulses
      for (const n of glowNodes) {
        const pulse = 0.5 + 0.5 * Math.sin(now * n.speed + n.phase);
        const a = n.maxA * pulse;
        const r = Math.max(width, height) * n.rad;
        const gx = width * n.rx;
        const gy = height * n.ry;
        const grad = ctx.createRadialGradient(gx, gy, 0, gx, gy, r);
        grad.addColorStop(0, `rgba(254, 240, 138, ${a.toFixed(3)})`);
        grad.addColorStop(0.28, `rgba(251, 191, 36, ${(a * 0.65).toFixed(3)})`);
        grad.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height);
      }

      // 2. Brilliant moving golden light beams across entire viewport
      for (const st of streaks) {
        const offset = Math.sin(now * st.speed + st.phase) * width * 0.25;
        const cx = width * st.baseX + offset;
        const grad = ctx.createLinearGradient(
          cx - width * st.width,
          0,
          cx + width * st.width,
          height
        );
        grad.addColorStop(0, "rgba(0, 0, 0, 0)");
        grad.addColorStop(0.5, `rgba(253, 224, 71, ${st.alpha})`);
        grad.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height);
      }

      // 3. Frequent blazing multi-bolt golden lightning & bright sky flashes
      if (now >= nextBoltAt) {
        bolts.push(buildMultiBranchStrike(width, height));
        if (Math.random() < 0.55) {
          bolts.push(buildMultiBranchStrike(width, height));
        }
        nextBoltAt = now + 380 + Math.random() * 680;
      }

      for (let i = bolts.length - 1; i >= 0; i--) {
        const b = bolts[i];
        const elapsed = now - b.createdAt;
        if (elapsed >= b.duration) {
          bolts.splice(i, 1);
          continue;
        }
        const p = elapsed / b.duration;
        let intensity = 1 - p;
        if (b.doublePulse) {
          if (p < 0.20) intensity = 1.0;
          else if (p < 0.34) intensity = 0.32;
          else if (p < 0.56) intensity = 0.96;
          else intensity = Math.max(0, (1 - p) / 0.44);
        } else {
          intensity = Math.pow(1 - p, 1.3);
        }

        const flashGrad = ctx.createRadialGradient(
          b.flashX,
          b.flashY,
          8,
          b.flashX,
          b.flashY,
          width * 0.45
        );
        flashGrad.addColorStop(0, `rgba(255, 251, 235, ${(intensity * 0.38).toFixed(3)})`);
        flashGrad.addColorStop(0.28, `rgba(253, 224, 71, ${(intensity * 0.24).toFixed(3)})`);
        flashGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = flashGrad;
        ctx.fillRect(0, 0, width, height);

        drawBoltGroup(b.mainSegs, 2.0, 10, intensity);
        for (const branch of b.branches) {
          drawBoltGroup(branch, 1.1, 6, intensity * 0.78);
        }
      }

      // 4. Rising brilliant golden sparks
      for (const e of embers) {
        e.x += e.vx;
        e.y += e.vy;
        e.twinkle += e.twinkleSpeed;
        if (e.y < -12) {
          e.y = height + 12;
          e.x = Math.random() * width;
        }
        if (e.x < -12) e.x = width + 12;
        if (e.x > width + 12) e.x = -12;

        const glowA = e.alpha * (0.45 + 0.55 * Math.sin(e.twinkle));
        ctx.save();
        ctx.fillStyle = `rgba(254, 240, 138, ${glowA.toFixed(3)})`;
        ctx.shadowColor = "#fbbf24";
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 5. Sparkling 4-point cinema star flares across the screen
      for (const sp of sparkles) {
        sp.x += sp.vx;
        sp.y += sp.vy;
        sp.phase += sp.speed;
        if (sp.y < -20) {
          sp.y = height + 20;
          sp.x = Math.random() * width;
        }
        const sPulse = Math.pow(Math.max(0, Math.sin(sp.phase)), 2.2);
        if (sPulse < 0.08) continue;

        const r = sp.size * (0.55 + 0.55 * sPulse);
        ctx.save();
        ctx.translate(sp.x, sp.y);
        ctx.fillStyle = `rgba(255, 251, 235, ${(0.88 * sPulse).toFixed(3)})`;
        ctx.shadowColor = "#fde047";
        ctx.shadowBlur = 18;
        ctx.beginPath();
        ctx.moveTo(0, -r);
        ctx.quadraticCurveTo(r * 0.14, -r * 0.14, r, 0);
        ctx.quadraticCurveTo(r * 0.14, r * 0.14, 0, r);
        ctx.quadraticCurveTo(-r * 0.14, r * 0.14, -r, 0);
        ctx.quadraticCurveTo(-r * 0.14, -r * 0.14, 0, -r);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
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
      <div className="absolute inset-0 bg-[#010100]" />

      {/* Ultra-dark contrast base framing bright golden hero */}
      {!imgFailed && (
        <img
          src={activeSrc}
          alt=""
          onError={() => setImgFailed(true)}
          className="absolute inset-0 w-full h-full object-cover object-center opacity-100 contrast-125 saturate-125 brightness-95"
        />
      )}

      {/* Blazing golden energy, lightning, streaks, and sparkles everywhere */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full mix-blend-screen"
      />

      {/* Strong perimeter golden rim illumination over deep dark vignette */}
      <div
        className="absolute inset-0"
        style={{
          boxShadow:
            "inset 0 0 120px rgba(245, 158, 11, 0.34), inset 0 0 38px rgba(253, 224, 71, 0.42)",
        }}
      />
    </div>
  );
}
