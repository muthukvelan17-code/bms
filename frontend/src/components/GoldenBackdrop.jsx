import React, { useEffect, useRef, useState } from "react";

function createGoldenBolt(x1, y1, x2, y2, displace, depth = 0) {
  if (depth >= 4 || displace < 4) {
    return [{ x1, y1, x2, y2 }];
  }
  const mx = (x1 + x2) * 0.5 + (Math.random() - 0.5) * displace;
  const my = (y1 + y2) * 0.5 + (Math.random() - 0.5) * displace * 0.68;
  return [
    ...createGoldenBolt(x1, y1, mx, my, displace * 0.55, depth + 1),
    ...createGoldenBolt(mx, my, x2, y2, displace * 0.55, depth + 1),
  ];
}

function buildOuterStrike(width, height) {
  // Anchor storm bolts strictly in outer sky/forest margins around Thor (never blocking Thor)
  const zoneRoll = Math.random();
  let startX;
  if (zoneRoll < 0.55) {
    startX = width * (0.04 + Math.random() * 0.34); // Left sky corridor
  } else {
    startX = width * (0.80 + Math.random() * 0.16); // Far-right sky corridor
  }
  const endX = startX + (Math.random() - 0.5) * width * 0.14;
  const startY = -height * 0.02;
  const endY = height * (0.28 + Math.random() * 0.36);

  const mainSegs = createGoldenBolt(
    startX,
    startY,
    endX,
    endY,
    Math.min(width, height) * 0.13
  );

  const branches = [];
  const branchCount = 1 + Math.floor(Math.random() * 2);
  for (let i = 0; i < branchCount; i++) {
    const anchor = mainSegs[Math.floor((0.2 + Math.random() * 0.6) * mainSegs.length)];
    if (!anchor) continue;
    branches.push(
      createGoldenBolt(
        anchor.x1,
        anchor.y1,
        anchor.x1 + (Math.random() - 0.5) * width * 0.14,
        anchor.y1 + height * (0.10 + Math.random() * 0.14),
        Math.min(width, height) * 0.07,
        1
      )
    );
  }

  return {
    mainSegs,
    branches,
    flashX: startX,
    flashY: height * 0.16,
    createdAt: performance.now(),
    duration: 320 + Math.random() * 240,
  };
}

/**
 * Balanced Luxury Golden Lighting Backdrop:
 * - Preserves Thor completely sharp, clear, and unobstructed as the main visual focus
 * - Masks away canvas glare over Thor's silhouette so lighting enhances the corners,
 *   edges, and surrounding dark forest without ever hiding or washing out Thor.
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

    // Subtle drifting golden sparks across background (kept light and clean)
    const embers = Array.from({ length: 65 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vy: -(0.25 + Math.random() * 0.55),
      vx: (Math.random() - 0.5) * 0.35,
      radius: 0.9 + Math.random() * 1.9,
      alpha: 0.25 + Math.random() * 0.45,
      twinkle: Math.random() * Math.PI * 2,
      twinkleSpeed: 0.035 + Math.random() * 0.05,
    }));

    const sparkles = Array.from({ length: 14 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vy: -(0.15 + Math.random() * 0.3),
      vx: (Math.random() - 0.5) * 0.2,
      size: 5 + Math.random() * 8,
      phase: Math.random() * Math.PI * 2,
      speed: 0.035 + Math.random() * 0.045,
    }));

    // Subtle moving diagonal gold streaks kept gentle so they never obscure Thor
    const streaks = [
      { baseX: 0.12, width: 0.14, speed: 0.00022, phase: 0.0, alpha: 0.055 },
      { baseX: 0.34, width: 0.14, speed: 0.00018, phase: 1.6, alpha: 0.045 },
      { baseX: 0.88, width: 0.14, speed: 0.00024, phase: 3.4, alpha: 0.05 },
    ];

    // Refined golden corner & edge glows framing the dark backdrop
    const glowNodes = [
      { rx: 0.03, ry: 0.05, rad: 0.38, speed: 0.0014, phase: 0.0, maxA: 0.14 },
      { rx: 0.97, ry: 0.05, rad: 0.38, speed: 0.0012, phase: 1.5, maxA: 0.13 },
      { rx: 0.03, ry: 0.95, rad: 0.38, speed: 0.0015, phase: 3.0, maxA: 0.14 },
      { rx: 0.97, ry: 0.95, rad: 0.38, speed: 0.0013, phase: 4.4, maxA: 0.13 },
      { rx: 0.50, ry: 0.02, rad: 0.42, speed: 0.0011, phase: 2.1, maxA: 0.10 },
      { rx: 0.14, ry: 0.50, rad: 0.35, speed: 0.0016, phase: 0.8, maxA: 0.11 },
    ];

    const bolts = [];
    let nextBoltAt = performance.now() + 450;

    const drawBoltGroup = (segs, coreWidth, glowWidth, alpha) => {
      if (!segs.length || alpha <= 0.01) return;
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      ctx.strokeStyle = `rgba(245, 158, 11, ${(alpha * 0.38).toFixed(3)})`;
      ctx.lineWidth = glowWidth;
      ctx.shadowColor = "#fbbf24";
      ctx.shadowBlur = 14;
      ctx.beginPath();
      for (const s of segs) {
        ctx.moveTo(s.x1, s.y1);
        ctx.lineTo(s.x2, s.y2);
      }
      ctx.stroke();

      ctx.strokeStyle = `rgba(253, 224, 71, ${(alpha * 0.72).toFixed(3)})`;
      ctx.lineWidth = Math.max(1.2, coreWidth * 1.8);
      ctx.shadowBlur = 8;
      ctx.stroke();

      ctx.strokeStyle = `rgba(255, 251, 235, ${(alpha * 0.85).toFixed(3)})`;
      ctx.lineWidth = coreWidth;
      ctx.shadowBlur = 0;
      ctx.stroke();
      ctx.restore();
    };

    const render = (now) => {
      ctx.clearRect(0, 0, width, height);

      // 1. Subtle perimeter & corner golden glows
      for (const n of glowNodes) {
        const pulse = 0.55 + 0.45 * Math.sin(now * n.speed + n.phase);
        const a = n.maxA * pulse;
        const r = Math.max(width, height) * n.rad;
        const gx = width * n.rx;
        const gy = height * n.ry;
        const grad = ctx.createRadialGradient(gx, gy, 0, gx, gy, r);
        grad.addColorStop(0, `rgba(251, 191, 36, ${a.toFixed(3)})`);
        grad.addColorStop(0.35, `rgba(217, 119, 6, ${(a * 0.5).toFixed(3)})`);
        grad.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height);
      }

      // 2. Soft moving diagonal golden light streaks
      for (const st of streaks) {
        const offset = Math.sin(now * st.speed + st.phase) * width * 0.18;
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

      // 3. Outer forest sky lightning flashes (kept clear of Thor's body)
      if (now >= nextBoltAt) {
        bolts.push(buildOuterStrike(width, height));
        nextBoltAt = now + 950 + Math.random() * 1450;
      }

      for (let i = bolts.length - 1; i >= 0; i--) {
        const b = bolts[i];
        const elapsed = now - b.createdAt;
        if (elapsed >= b.duration) {
          bolts.splice(i, 1);
          continue;
        }
        const p = elapsed / b.duration;
        const intensity = p < 0.22 ? 0.85 : Math.pow(1 - p, 1.4);

        const flashGrad = ctx.createRadialGradient(
          b.flashX,
          b.flashY,
          8,
          b.flashX,
          b.flashY,
          width * 0.26
        );
        flashGrad.addColorStop(0, `rgba(253, 224, 71, ${(intensity * 0.16).toFixed(3)})`);
        flashGrad.addColorStop(0.45, `rgba(245, 158, 11, ${(intensity * 0.08).toFixed(3)})`);
        flashGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = flashGrad;
        ctx.fillRect(0, 0, width, height);

        drawBoltGroup(b.mainSegs, 1.3, 6, intensity);
        for (const branch of b.branches) {
          drawBoltGroup(branch, 0.85, 4, intensity * 0.65);
        }
      }

      // 4. Drifting golden embers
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
        ctx.fillStyle = `rgba(253, 224, 71, ${glowA.toFixed(3)})`;
        ctx.shadowColor = "#f59e0b";
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 5. Subtle 4-point cinema sparkles
      for (const sp of sparkles) {
        sp.x += sp.vx;
        sp.y += sp.vy;
        sp.phase += sp.speed;
        if (sp.y < -20) {
          sp.y = height + 20;
          sp.x = Math.random() * width;
        }
        const sPulse = Math.pow(Math.max(0, Math.sin(sp.phase)), 2.2);
        if (sPulse < 0.12) continue;

        const r = sp.size * (0.5 + 0.5 * sPulse);
        ctx.save();
        ctx.translate(sp.x, sp.y);
        ctx.fillStyle = `rgba(254, 243, 199, ${(0.65 * sPulse).toFixed(3)})`;
        ctx.shadowColor = "#fbbf24";
        ctx.shadowBlur = 10;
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

      // 6. Softly mask out overlay glare directly over Thor so he stays 100% clear & unobscured
      ctx.save();
      ctx.globalCompositeOperation = "destination-out";
      const thorCX = width * 0.65;
      const thorCY = height * 0.66;
      const thorRad = Math.max(width, height) * 0.25;
      const maskGrad = ctx.createRadialGradient(
        thorCX,
        thorCY,
        thorRad * 0.25,
        thorCX,
        thorCY,
        thorRad
      );
      maskGrad.addColorStop(0, "rgba(0, 0, 0, 0.92)");
      maskGrad.addColorStop(0.55, "rgba(0, 0, 0, 0.55)");
      maskGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = maskGrad;
      ctx.beginPath();
      ctx.arc(thorCX, thorCY, thorRad, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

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
      <div className="absolute inset-0 bg-[#020201]" />

      {/* Crisp balanced golden Thor widescreen hero */}
      {!imgFailed && (
        <img
          src={activeSrc}
          alt=""
          onError={() => setImgFailed(true)}
          className="absolute inset-0 w-full h-full object-cover object-center opacity-100 contrast-105 saturate-105"
        />
      )}

      {/* Balanced ambient golden lighting, masked away from Thor himself */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full mix-blend-screen"
      />

      {/* Refined golden perimeter rim glow */}
      <div
        className="absolute inset-0"
        style={{
          boxShadow:
            "inset 0 0 80px rgba(245, 158, 11, 0.16), inset 0 0 22px rgba(251, 191, 36, 0.20)",
        }}
      />
    </div>
  );
}
