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

function buildDynamicStrike(width, height) {
  // Dynamic strikes across left, top-center, far-right, and lower-edge areas (avoiding Thor's face/body center 0.52..0.76)
  const zonePick = Math.random();
  let startX;
  let endX;
  let startY;
  let endY;

  if (zonePick < 0.42) {
    // Left forest & sidebar area
    startX = width * (0.03 + Math.random() * 0.36);
    endX = startX + (Math.random() - 0.45) * width * 0.18;
    startY = -height * 0.02;
    endY = height * (0.38 + Math.random() * 0.50);
  } else if (zonePick < 0.72) {
    // Upper sky arcing across top of dashboard
    startX = width * (0.18 + Math.random() * 0.64);
    endX = startX + (Math.random() < 0.5 ? -1 : 1) * width * (0.10 + Math.random() * 0.16);
    startY = -height * 0.02;
    endY = height * (0.20 + Math.random() * 0.24);
  } else {
    // Far-right forest edge beside Thor
    startX = width * (0.80 + Math.random() * 0.18);
    endX = startX + (Math.random() - 0.55) * width * 0.14;
    startY = -height * 0.02;
    endY = height * (0.36 + Math.random() * 0.54);
  }

  const mainSegs = createGoldenBolt(
    startX,
    startY,
    endX,
    endY,
    Math.min(width, height) * 0.15
  );

  const branches = [];
  const branchCount = 2 + Math.floor(Math.random() * 3);
  for (let i = 0; i < branchCount; i++) {
    const anchor =
      mainSegs[Math.floor((0.15 + Math.random() * 0.65) * mainSegs.length)];
    if (!anchor) continue;
    branches.push(
      createGoldenBolt(
        anchor.x1,
        anchor.y1,
        anchor.x1 + (Math.random() - 0.5) * width * 0.18,
        anchor.y1 + height * (0.10 + Math.random() * 0.20),
        Math.min(width, height) * 0.08,
        1
      )
    );
  }

  return {
    mainSegs,
    branches,
    flashX: (startX + endX) * 0.5,
    flashY: startY + (endY - startY) * 0.35,
    createdAt: performance.now(),
    duration: 240 + Math.random() * 200,
    doublePulse: Math.random() < 0.75,
  };
}

/**
 * Marvel-style Dark Thor Backdrop with Pure Dynamic Golden Lightning:
 * - Maintains a deep, crisp dark background keeping Thor sharp and unmistakable
 * - ZERO permanent yellow/golden background fog or static corner glow
 * - Frequent, intense golden lightning bolts dynamically flashing across the whole dashboard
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

    const bolts = [];
    let nextBoltAt = performance.now() + 120;

    const drawBoltGroup = (segs, coreWidth, glowWidth, alpha) => {
      if (!segs.length || alpha <= 0.01) return;
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      // Brilliant electric gold outer arc
      ctx.strokeStyle = `rgba(245, 158, 11, ${(alpha * 0.62).toFixed(3)})`;
      ctx.lineWidth = glowWidth;
      ctx.shadowColor = "#fbbf24";
      ctx.shadowBlur = 24;
      ctx.beginPath();
      for (const s of segs) {
        ctx.moveTo(s.x1, s.y1);
        ctx.lineTo(s.x2, s.y2);
      }
      ctx.stroke();

      // Intense golden core glow
      ctx.strokeStyle = `rgba(253, 224, 71, ${(alpha * 0.96).toFixed(3)})`;
      ctx.lineWidth = Math.max(1.6, coreWidth * 2.1);
      ctx.shadowColor = "#fde047";
      ctx.shadowBlur = 12;
      ctx.stroke();

      // White-hot lightning filament center
      ctx.strokeStyle = `rgba(255, 255, 255, ${Math.min(1, alpha * 1.1).toFixed(3)})`;
      ctx.lineWidth = coreWidth;
      ctx.shadowBlur = 0;
      ctx.stroke();
      ctx.restore();
    };

    const render = (now) => {
      ctx.clearRect(0, 0, width, height);

      // Frequent dynamic golden lightning strikes across different screen areas
      if (now >= nextBoltAt) {
        bolts.push(buildDynamicStrike(width, height));
        if (Math.random() < 0.45) {
          bolts.push(buildDynamicStrike(width, height));
        }
        nextBoltAt = now + 280 + Math.random() * 480;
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
          else if (p < 0.34) intensity = 0.22;
          else if (p < 0.56) intensity = 0.96;
          else intensity = Math.max(0, (1 - p) / 0.44);
        } else {
          intensity = Math.pow(1 - p, 1.35);
        }

        // Transient localized flash emitted ONLY by this lightning bolt during its strike
        const flashGrad = ctx.createRadialGradient(
          b.flashX,
          b.flashY,
          6,
          b.flashX,
          b.flashY,
          width * 0.26
        );
        flashGrad.addColorStop(
          0,
          `rgba(254, 240, 138, ${(intensity * 0.28).toFixed(3)})`
        );
        flashGrad.addColorStop(
          0.4,
          `rgba(245, 158, 11, ${(intensity * 0.12).toFixed(3)})`
        );
        flashGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = flashGrad;
        ctx.fillRect(0, 0, width, height);

        drawBoltGroup(b.mainSegs, 1.8, 9, intensity);
        for (const branch of b.branches) {
          drawBoltGroup(branch, 1.0, 5, intensity * 0.78);
        }
      }

      // Protect Thor cleanly so lightning flashes never cover or obscure him
      ctx.save();
      ctx.globalCompositeOperation = "destination-out";
      const thorCX = width * 0.65;
      const thorCY = height * 0.67;
      const thorRad = Math.max(width, height) * 0.24;
      const maskGrad = ctx.createRadialGradient(
        thorCX,
        thorCY,
        thorRad * 0.32,
        thorCX,
        thorCY,
        thorRad
      );
      maskGrad.addColorStop(0, "rgba(0, 0, 0, 0.96)");
      maskGrad.addColorStop(0.55, "rgba(0, 0, 0, 0.65)");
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

      {/* Dark Marvel-cinema contrast Thor background — completely unobstructed */}
      {!imgFailed && (
        <img
          src={activeSrc}
          alt=""
          onError={() => setImgFailed(true)}
          className="absolute inset-0 w-full h-full object-cover object-center opacity-100 contrast-110 saturate-105"
        />
      )}

      {/* Pure dynamic golden lightning storm only — zero permanent yellow haze */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full mix-blend-screen"
      />
    </div>
  );
}
