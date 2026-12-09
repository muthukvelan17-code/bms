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
 * Luxurious Dark Golden Control Room Backdrop:
 * - Features the enlarged 16:9 golden-lightning hero image cleanly framed
 *   against an extremely dark obsidian forest background.
 * - Renders continuous moving golden light streaks, drifting golden embers,
 *   and luminous golden lightning flashes across the display.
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

    // Floating golden ember particles
    const embers = Array.from({ length: 42 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vy: -(0.25 + Math.random() * 0.65),
      vx: (Math.random() - 0.5) * 0.35,
      radius: 0.9 + Math.random() * 2.1,
      alpha: 0.25 + Math.random() * 0.65,
      twinkle: Math.random() * Math.PI * 2,
    }));

    // Subtle moving diagonal golden light streaks
    const streaks = [
      { baseX: 0.22, width: 0.14, speed: 0.00018, phase: 0.2, alpha: 0.08 },
      { baseX: 0.64, width: 0.18, speed: 0.00014, phase: 1.9, alpha: 0.11 },
      { baseX: 0.45, width: 0.10, speed: 0.00022, phase: 3.7, alpha: 0.07 },
    ];

    const bolts = [];
    let nextBoltAt = performance.now() + 350;

    const render = (now) => {
      ctx.clearRect(0, 0, width, height);

      // 1. Continuous moving golden light streaks gliding smoothly across screen
      for (const st of streaks) {
        const offset = Math.sin(now * st.speed + st.phase) * width * 0.22;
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

      // 2. Subtle continuous golden lightning surges near the hero sky & upper canopy
      if (now >= nextBoltAt) {
        const startX = width * (0.50 + Math.random() * 0.32);
        const endX = startX + (Math.random() - 0.5) * width * 0.16;
        bolts.push({
          segs: createGoldenBolt(
            startX,
            -height * 0.02,
            endX,
            height * (0.36 + Math.random() * 0.24),
            Math.min(width, height) * 0.12
          ),
          flashX: startX,
          flashY: height * 0.22,
          createdAt: now,
          duration: 320 + Math.random() * 240,
        });
        nextBoltAt = now + 1100 + Math.random() * 1700;
      }

      for (let i = bolts.length - 1; i >= 0; i--) {
        const b = bolts[i];
        const elapsed = now - b.createdAt;
        if (elapsed >= b.duration) {
          bolts.splice(i, 1);
          continue;
        }
        const p = elapsed / b.duration;
        const intensity = p < 0.25 ? 0.95 : Math.pow(1 - p, 1.4);

        const flashGrad = ctx.createRadialGradient(
          b.flashX,
          b.flashY,
          10,
          b.flashX,
          b.flashY,
          width * 0.38
        );
        flashGrad.addColorStop(0, `rgba(254, 240, 138, ${(intensity * 0.26).toFixed(3)})`);
        flashGrad.addColorStop(0.4, `rgba(245, 158, 11, ${(intensity * 0.12).toFixed(3)})`);
        flashGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = flashGrad;
        ctx.fillRect(0, 0, width, height);

        ctx.save();
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.strokeStyle = `rgba(251, 191, 36, ${(intensity * 0.45).toFixed(3)})`;
        ctx.lineWidth = 7;
        ctx.shadowColor = "#fbbf24";
        ctx.shadowBlur = 18;
        ctx.beginPath();
        for (const s of b.segs) {
          ctx.moveTo(s.x1, s.y1);
          ctx.lineTo(s.x2, s.y2);
        }
        ctx.stroke();

        ctx.strokeStyle = `rgba(254, 249, 195, ${(intensity * 0.95).toFixed(3)})`;
        ctx.lineWidth = 1.6;
        ctx.shadowBlur = 6;
        ctx.stroke();
        ctx.restore();
      }

      // 3. Drifting luminous golden ember sparks
      for (const e of embers) {
        e.x += e.vx;
        e.y += e.vy;
        e.twinkle += 0.04;
        if (e.y < -10) {
          e.y = height + 10;
          e.x = Math.random() * width;
        }
        if (e.x < -10) e.x = width + 10;
        if (e.x > width + 10) e.x = -10;

        const glowA = e.alpha * (0.55 + 0.45 * Math.sin(e.twinkle));
        ctx.save();
        ctx.fillStyle = `rgba(253, 224, 71, ${glowA.toFixed(3)})`;
        ctx.shadowColor = "#f59e0b";
        ctx.shadowBlur = 10;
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

      {/* Continuous animated golden light streaks, lightning & sparks */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full mix-blend-screen"
      />

      {/* Deep obsidian dramatic shadows around edges preserving bright golden hero */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 68% 72% at 64% 58%, rgba(251, 191, 36, 0.05) 0%, rgba(8, 6, 2, 0.25) 60%, rgba(3, 2, 1, 0.72) 100%)",
        }}
      />
    </div>
  );
}
