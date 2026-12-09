import React, { useEffect, useRef, useState } from "react";

function createGoldenBolt(x1, y1, x2, y2, displace, depth = 0) {
  if (depth >= 4 || displace < 4) {
    return [{ x1, y1, x2, y2 }];
  }
  const mx = (x1 + x2) * 0.5 + (Math.random() - 0.5) * displace;
  const my = (y1 + y2) * 0.5 + (Math.random() - 0.5) * displace * 0.65;
  return [
    ...createGoldenBolt(x1, y1, mx, my, displace * 0.55, depth + 1),
    ...createGoldenBolt(mx, my, x2, y2, displace * 0.55, depth + 1),
  ];
}

/**
 * Full-Screen Luxurious Golden Lighting Backdrop:
 * - Expands dynamic golden lighting across every corner & edge (top, bottom, left, right)
 * - Continuous golden lightning strikes spanning left, center, and right sky
 * - Moving golden light streaks, corner/perimeter glows, and rising embers everywhere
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

    // 85 glowing golden embers distributed evenly across ALL sections of the screen
    const embers = Array.from({ length: 85 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vy: -(0.3 + Math.random() * 0.75),
      vx: (Math.random() - 0.5) * 0.45,
      radius: 1.0 + Math.random() * 2.6,
      alpha: 0.35 + Math.random() * 0.6,
      twinkle: Math.random() * Math.PI * 2,
    }));

    // Continuous moving golden light streaks spanning left, center, right, top & bottom
    const streaks = [
      { baseX: 0.14, width: 0.18, speed: 0.00024, phase: 0.0, alpha: 0.14 },
      { baseX: 0.38, width: 0.16, speed: 0.00019, phase: 1.4, alpha: 0.12 },
      { baseX: 0.62, width: 0.20, speed: 0.00016, phase: 2.8, alpha: 0.15 },
      { baseX: 0.86, width: 0.18, speed: 0.00022, phase: 4.3, alpha: 0.13 },
    ];

    // Breathing golden light nodes anchored across all corners & borders
    const glowNodes = [
      { rx: 0.04, ry: 0.06, rad: 0.42, speed: 0.0014, phase: 0.0, maxA: 0.24 }, // Top-left
      { rx: 0.96, ry: 0.06, rad: 0.42, speed: 0.0012, phase: 1.5, maxA: 0.22 }, // Top-right
      { rx: 0.04, ry: 0.94, rad: 0.42, speed: 0.0015, phase: 3.1, maxA: 0.24 }, // Bottom-left
      { rx: 0.96, ry: 0.94, rad: 0.42, speed: 0.0013, phase: 4.6, maxA: 0.22 }, // Bottom-right
      { rx: 0.50, ry: 0.02, rad: 0.48, speed: 0.0011, phase: 2.1, maxA: 0.18 }, // Top-center
      { rx: 0.50, ry: 0.98, rad: 0.48, speed: 0.0016, phase: 5.2, maxA: 0.18 }, // Bottom-center
      { rx: 0.16, ry: 0.50, rad: 0.38, speed: 0.0017, phase: 0.8, maxA: 0.16 }, // Mid-left (sidebar)
    ];

    const bolts = [];
    let nextBoltAt = performance.now() + 180;

    const render = (now) => {
      ctx.clearRect(0, 0, width, height);

      // 1. Continuous pulsing golden corner & perimeter glows across ALL edges
      for (const n of glowNodes) {
        const pulse = 0.55 + 0.45 * Math.sin(now * n.speed + n.phase);
        const a = n.maxA * pulse;
        const r = Math.max(width, height) * n.rad;
        const gx = width * n.rx;
        const gy = height * n.ry;
        const grad = ctx.createRadialGradient(gx, gy, 0, gx, gy, r);
        grad.addColorStop(0, `rgba(253, 224, 71, ${(a * 0.9).toFixed(3)})`);
        grad.addColorStop(0.35, `rgba(245, 158, 11, ${(a * 0.55).toFixed(3)})`);
        grad.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height);
      }

      // 2. Continuous gliding diagonal golden light streaks across entire display
      for (const st of streaks) {
        const offset = Math.sin(now * st.speed + st.phase) * width * 0.24;
        const cx = width * st.baseX + offset;
        const grad = ctx.createLinearGradient(
          cx - width * st.width,
          0,
          cx + width * st.width,
          height
        );
        grad.addColorStop(0, "rgba(0, 0, 0, 0)");
        grad.addColorStop(0.5, `rgba(251, 191, 36, ${st.alpha})`);
        grad.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height);
      }

      // 3. Full-width golden lightning bolts striking across left, center, and right
      if (now >= nextBoltAt) {
        const zones = [0.08, 0.26, 0.48, 0.72, 0.90];
        const baseZone = zones[Math.floor(Math.random() * zones.length)];
        const startX = width * Math.max(0.03, Math.min(0.97, baseZone + (Math.random() - 0.5) * 0.14));
        const endX = startX + (Math.random() - 0.5) * width * 0.18;
        const fromBottom = Math.random() < 0.22;
        const startY = fromBottom ? height * 1.02 : -height * 0.02;
        const endY = fromBottom
          ? height * (0.55 + Math.random() * 0.25)
          : height * (0.28 + Math.random() * 0.42);

        bolts.push({
          segs: createGoldenBolt(
            startX,
            startY,
            endX,
            endY,
            Math.min(width, height) * 0.14
          ),
          flashX: startX,
          flashY: fromBottom ? height * 0.85 : height * 0.18,
          createdAt: now,
          duration: 340 + Math.random() * 260,
        });
        nextBoltAt = now + 700 + Math.random() * 1100;
      }

      for (let i = bolts.length - 1; i >= 0; i--) {
        const b = bolts[i];
        const elapsed = now - b.createdAt;
        if (elapsed >= b.duration) {
          bolts.splice(i, 1);
          continue;
        }
        const p = elapsed / b.duration;
        const intensity = p < 0.22 ? 1.0 : Math.pow(1 - p, 1.35);

        const flashGrad = ctx.createRadialGradient(
          b.flashX,
          b.flashY,
          10,
          b.flashX,
          b.flashY,
          width * 0.42
        );
        flashGrad.addColorStop(0, `rgba(254, 240, 138, ${(intensity * 0.30).toFixed(3)})`);
        flashGrad.addColorStop(0.4, `rgba(245, 158, 11, ${(intensity * 0.15).toFixed(3)})`);
        flashGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = flashGrad;
        ctx.fillRect(0, 0, width, height);

        ctx.save();
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.strokeStyle = `rgba(251, 191, 36, ${(intensity * 0.52).toFixed(3)})`;
        ctx.lineWidth = 8;
        ctx.shadowColor = "#fbbf24";
        ctx.shadowBlur = 20;
        ctx.beginPath();
        for (const s of b.segs) {
          ctx.moveTo(s.x1, s.y1);
          ctx.lineTo(s.x2, s.y2);
        }
        ctx.stroke();

        ctx.strokeStyle = `rgba(254, 249, 195, ${(intensity * 0.95).toFixed(3)})`;
        ctx.lineWidth = 1.7;
        ctx.shadowBlur = 8;
        ctx.stroke();
        ctx.restore();
      }

      // 4. Drifting golden sparks across entire viewport
      for (const e of embers) {
        e.x += e.vx;
        e.y += e.vy;
        e.twinkle += 0.045;
        if (e.y < -10) {
          e.y = height + 10;
          e.x = Math.random() * width;
        }
        if (e.x < -10) e.x = width + 10;
        if (e.x > width + 10) e.x = -10;

        const glowA = e.alpha * (0.5 + 0.5 * Math.sin(e.twinkle));
        ctx.save();
        ctx.fillStyle = `rgba(253, 224, 71, ${glowA.toFixed(3)})`;
        ctx.shadowColor = "#fbbf24";
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.radius, 0, Math.PI * 2);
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
      <div className="absolute inset-0 bg-[#040301]" />

      {/* Enlarged 16:9 Golden Hero image framed across widescreen */}
      {!imgFailed && (
        <img
          src={activeSrc}
          alt=""
          onError={() => setImgFailed(true)}
          className="absolute inset-0 w-full h-full object-cover object-center opacity-100 contrast-110 saturate-115"
        />
      )}

      {/* Full-display animated golden lighting, corner glows, lightning & embers */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full mix-blend-screen"
      />

      {/* Luminous golden perimeter rim glow instead of dark corners */}
      <div
        className="absolute inset-0"
        style={{
          boxShadow:
            "inset 0 0 95px rgba(245, 158, 11, 0.24), inset 0 0 28px rgba(253, 224, 71, 0.28)",
        }}
      />
    </div>
  );
}
