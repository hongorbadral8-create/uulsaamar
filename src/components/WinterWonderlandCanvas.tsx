import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';

export interface WinterCanvasHandle {
  triggerFireworks: () => void;
  triggerGoldBurst: (normX?: number, normY?: number) => void;
}

interface Snowflake {
  x: number;
  y: number;
  radius: number;
  speedY: number;
  driftPhase: number;
  driftSpeed: number;
  opacity: number;
}

interface Stardust {
  x: number;
  y: number;
  radius: number;
  speedY: number;
  speedX: number;
  alpha: number;
  twinklePhase: number;
  color: string;
}

interface BokehOrb {
  x: number;
  y: number;
  radius: number;
  vx: number;
  vy: number;
  color: string;
  alpha: number;
}

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  gravity: number;
}

interface SkyStar {
  x: number;
  y: number;
  radius: number;
  phase: number;
  speed: number;
}

const GOLD_COLORS = ['#FFD700', '#F5C451', '#FFF3B0', '#F47900', '#FFAA33'];

function drawFlyingSantaSleigh(
  ctx: CanvasRenderingContext2D,
  anchorX: number,
  anchorY: number,
  stridePhase: number,
  scale: number
) {
  ctx.save();
  ctx.translate(anchorX, anchorY);
  ctx.scale(scale, scale);

  // Soft golden moonlight halo around the sleigh & reindeer
  const halo = ctx.createRadialGradient(-40, -10, 8, -40, -10, 175);
  halo.addColorStop(0, 'rgba(255, 215, 0, 0.16)');
  halo.addColorStop(0.55, 'rgba(244, 121, 0, 0.06)');
  halo.addColorStop(1, 'rgba(255, 215, 0, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(-40, -10, 175, 0, Math.PI * 2);
  ctx.fill();

  // Golden magic reins connecting sleigh to reindeer team
  ctx.strokeStyle = 'rgba(255, 215, 0, 0.55)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-112, -12);
  ctx.quadraticCurveTo(-55, -2, 84, -18);
  ctx.stroke();

  // --- Draw Sleigh & Santa (trailing behind at negative x) ---
  ctx.save();
  ctx.translate(-145, 0);

  // Sleigh golden runners
  ctx.strokeStyle = '#FFD700';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-28, 12);
  ctx.lineTo(28, 12);
  ctx.quadraticCurveTo(40, 12, 36, 2);
  ctx.stroke();

  // Sleigh body silhouette with golden trim
  ctx.fillStyle = '#0F3824';
  ctx.strokeStyle = '#F5C451';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-26, 8);
  ctx.quadraticCurveTo(-30, -12, -14, -14);
  ctx.lineTo(4, -6);
  ctx.quadraticCurveTo(18, -4, 24, -12);
  ctx.quadraticCurveTo(30, -2, 22, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Gift sack silhouette
  ctx.fillStyle = '#F47900';
  ctx.beginPath();
  ctx.arc(-14, -15, 8, 0, Math.PI * 2);
  ctx.fill();

  // Santa silhouette
  ctx.fillStyle = '#FFF3B0';
  ctx.beginPath();
  ctx.arc(0, -22, 6, 0, Math.PI * 2); // Head
  ctx.fill();
  ctx.fillStyle = '#F47900';
  ctx.beginPath();
  ctx.moveTo(-6, -24);
  ctx.lineTo(5, -26);
  ctx.lineTo(-2, -34);
  ctx.closePath(); // Hat
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(-2, -34, 2.2, 0, Math.PI * 2); // Pom-pom
  ctx.fill();

  ctx.restore();

  // --- Draw 4 Galloping Reindeer ---
  const reindeerPositions = [
    { x: -58, y: -4 },
    { x: -12, y: -11 },
    { x: 36, y: -16 },
    { x: 84, y: -20 }, // Lead reindeer
  ];

  reindeerPositions.forEach((pos, idx) => {
    const phase = stridePhase + idx * 0.85;
    const bob = Math.sin(phase) * 2.8;
    const frontLegAngle = Math.sin(phase) * 0.55;
    const backLegAngle = -Math.sin(phase) * 0.5;
    const isLead = idx === reindeerPositions.length - 1;

    ctx.save();
    ctx.translate(pos.x, pos.y + bob);

    // Body
    ctx.fillStyle = isLead ? '#F5C451' : '#D4AF37';
    ctx.beginPath();
    ctx.ellipse(0, 0, 12, 5.2, -0.1, 0, Math.PI * 2);
    ctx.fill();

    // Neck & Head
    ctx.beginPath();
    ctx.moveTo(8, -2);
    ctx.lineTo(15, -12);
    ctx.lineTo(20, -10);
    ctx.lineTo(14, 1);
    ctx.closePath();
    ctx.fill();

    // Antlers
    ctx.strokeStyle = '#FFF3B0';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(15, -12);
    ctx.lineTo(11, -21);
    ctx.moveTo(13, -17);
    ctx.lineTo(17, -20);
    ctx.moveTo(15, -12);
    ctx.lineTo(19, -19);
    ctx.stroke();

    // Front & Back animated legs
    ctx.strokeStyle = '#FFD700';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(8, 3);
    ctx.lineTo(8 + Math.sin(frontLegAngle) * 8, 12);
    ctx.moveTo(-8, 3);
    ctx.lineTo(-8 + Math.sin(backLegAngle) * 8, 12);
    ctx.stroke();

    // Lead reindeer glowing orange-gold nose beacon
    if (isLead) {
      ctx.fillStyle = 'rgba(244, 121, 0, 0.35)';
      ctx.beginPath();
      ctx.arc(21, -10, 7.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FF7A00';
      ctx.beginPath();
      ctx.arc(21, -10, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  });

  ctx.restore();
}

export const WinterWonderlandCanvas = forwardRef<WinterCanvasHandle>(function WinterWonderlandCanvas(
  _props,
  ref
) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sparksRef = useRef<SparkParticle[]>([]);
  const sizeRef = useRef({ width: 1440, height: 900 });

  const spawnBurstAt = (px: number, py: number, count: number, speedScale = 1) => {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
      const speed = (1.8 + Math.random() * 5.2) * speedScale;
      sparksRef.current.push({
        x: px,
        y: py,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0,
        maxLife: 46 + Math.random() * 34,
        size: 1.5 + Math.random() * 2.5,
        color: GOLD_COLORS[Math.floor(Math.random() * GOLD_COLORS.length)],
        gravity: 0.055,
      });
    }
  };

  useImperativeHandle(ref, () => ({
    triggerFireworks: () => {
      const { width, height } = sizeRef.current;
      const bursts = [
        { x: width * 0.25, y: height * 0.28, delay: 0 },
        { x: width * 0.75, y: height * 0.26, delay: 200 },
        { x: width * 0.5, y: height * 0.2, delay: 420 },
        { x: width * 0.35, y: height * 0.38, delay: 650 },
        { x: width * 0.65, y: height * 0.36, delay: 860 },
      ];
      bursts.forEach((b) => {
        window.setTimeout(() => {
          spawnBurstAt(b.x, b.y, 58, 1.25);
        }, b.delay);
      });
    },
    triggerGoldBurst: (normX = 0.5, normY = 0.45) => {
      const { width, height } = sizeRef.current;
      spawnBurstAt(width * normX, height * normY, 72, 1.35);
    },
  }));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let animId = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = window.innerWidth;
      const height = window.innerHeight;
      sizeRef.current = { width, height };
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const { width: initW, height: initH } = sizeRef.current;

    // Layer 0: Twinkling diamond stars in winter sky
    const skyStars: SkyStar[] = Array.from({ length: 36 }, () => ({
      x: Math.random() * initW,
      y: Math.random() * (initH * 0.55),
      radius: 0.7 + Math.random() * 1.4,
      phase: Math.random() * Math.PI * 2,
      speed: 0.025 + Math.random() * 0.04,
    }));

    // Layer 1: Warm Christmas Bokeh Orbs
    const bokehOrbs: BokehOrb[] = Array.from({ length: 14 }, (_, idx) => ({
      x: Math.random() * initW,
      y: Math.random() * initH,
      radius: 50 + Math.random() * 105,
      vx: (Math.random() - 0.5) * 0.22,
      vy: (Math.random() - 0.5) * 0.18,
      color: idx % 3 === 0 ? '244, 121, 0' : idx % 3 === 1 ? '255, 215, 0' : '15, 56, 36',
      alpha: idx % 3 === 2 ? 0.16 : 0.075,
    }));

    // Layer 2: Multi-layered Falling Snow
    const snowCount = initW < 640 ? 48 : 85;
    const snowflakes: Snowflake[] = Array.from({ length: snowCount }, () => ({
      x: Math.random() * initW,
      y: Math.random() * initH,
      radius: 0.9 + Math.random() * 2.4,
      speedY: 0.45 + Math.random() * 1.15,
      driftPhase: Math.random() * Math.PI * 2,
      driftSpeed: 0.01 + Math.random() * 0.018,
      opacity: 0.25 + Math.random() * 0.55,
    }));

    // Layer 3: Floating Golden Stardust
    const stardust: Stardust[] = Array.from({ length: 34 }, () => ({
      x: Math.random() * initW,
      y: Math.random() * initH,
      radius: 1.0 + Math.random() * 1.9,
      speedY: -(0.2 + Math.random() * 0.45),
      speedX: (Math.random() - 0.5) * 0.24,
      alpha: 0.35 + Math.random() * 0.55,
      twinklePhase: Math.random() * Math.PI * 2,
      color: GOLD_COLORS[Math.floor(Math.random() * GOLD_COLORS.length)],
    }));

    // Flying Santa Sleigh state (starts already visible in sky!)
    let sleighX = initW * 0.16;
    let sleighTime = 0;
    let frameTick = 0;

    const renderFrame = (animate: boolean) => {
      const { width, height } = sizeRef.current;
      ctx.clearRect(0, 0, width, height);
      if (animate) {
        sleighTime += 0.016;
        frameTick += 1;
      }

      // 1) Twinkling sky stars
      for (const star of skyStars) {
        if (animate) star.phase += star.speed;
        const glow = 0.25 + 0.75 * Math.abs(Math.sin(star.phase));
        ctx.fillStyle = '#FFF3B0';
        ctx.globalAlpha = glow * 0.65;
        ctx.beginPath();
        ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // 2) Soft bokeh lights
      for (const orb of bokehOrbs) {
        if (animate) {
          orb.x += orb.vx;
          orb.y += orb.vy;
          if (orb.x < -orb.radius) orb.x = width + orb.radius;
          if (orb.x > width + orb.radius) orb.x = -orb.radius;
          if (orb.y < -orb.radius) orb.y = height + orb.radius;
          if (orb.y > height + orb.radius) orb.y = -orb.radius;
        }
        const grad = ctx.createRadialGradient(orb.x, orb.y, 0, orb.x, orb.y, orb.radius);
        grad.addColorStop(0, `rgba(${orb.color}, ${orb.alpha})`);
        grad.addColorStop(1, `rgba(${orb.color}, 0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(orb.x, orb.y, orb.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      // 3) Falling snow
      for (const flake of snowflakes) {
        if (animate) {
          flake.y += flake.speedY;
          flake.driftPhase += flake.driftSpeed;
          flake.x += Math.sin(flake.driftPhase) * 0.45;
          if (flake.y > height + 8) {
            flake.y = -8;
            flake.x = Math.random() * width;
          }
          if (flake.x > width + 8) flake.x = -8;
          if (flake.x < -8) flake.x = width + 8;
        }
        ctx.fillStyle = `rgba(255, 255, 255, ${flake.opacity})`;
        ctx.beginPath();
        ctx.arc(flake.x, flake.y, flake.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      // 4) Golden stardust (fast 2-pass halo)
      for (const dust of stardust) {
        if (animate) {
          dust.y += dust.speedY;
          dust.x += dust.speedX;
          dust.twinklePhase += 0.04;
          if (dust.y < -10) {
            dust.y = height + 10;
            dust.x = Math.random() * width;
          }
          if (dust.x < -10) dust.x = width + 10;
          if (dust.x > width + 10) dust.x = -10;
        }
        const twinkle = 0.45 + 0.55 * Math.sin(dust.twinklePhase);
        ctx.fillStyle = dust.color;
        ctx.globalAlpha = dust.alpha * twinkle * 0.24;
        ctx.beginPath();
        ctx.arc(dust.x, dust.y, dust.radius * 2.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = dust.alpha * twinkle;
        ctx.beginPath();
        ctx.arc(dust.x, dust.y, dust.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      // 5) Flying Santa Claus & Reindeer Sleigh across the winter sky
      const sleighScale = width < 640 ? 0.52 : 0.78;
      if (animate) {
        sleighX += width < 640 ? 0.95 : 1.35;
        if (sleighX > width + 240) {
          sleighX = -220;
        }
      }
      const baseSkyY = width < 640 ? height * 0.16 : height * 0.17;
      const sleighY = baseSkyY + Math.sin(sleighX * 0.0065) * 24;
      drawFlyingSantaSleigh(ctx, sleighX, sleighY, sleighTime * 7.5, sleighScale);

      // Emit golden magic stardust wake from sleigh runners
      if (animate && frameTick % 3 === 0) {
        sparksRef.current.push({
          x: sleighX - 155 * sleighScale,
          y: sleighY + 6 * sleighScale + (Math.random() - 0.5) * 10,
          vx: -(0.6 + Math.random() * 1.1),
          vy: (Math.random() - 0.4) * 0.6,
          life: 0,
          maxLife: 36 + Math.random() * 20,
          size: 1.1 + Math.random() * 1.4,
          color: GOLD_COLORS[Math.floor(Math.random() * GOLD_COLORS.length)],
          gravity: 0.012,
        });
      }

      // 6) Active firework / sleigh trail / merge sparks
      const activeSparks: SparkParticle[] = [];
      for (const s of sparksRef.current) {
        s.life += 1;
        if (s.life >= s.maxLife) continue;
        s.x += s.vx;
        s.y += s.vy;
        s.vy += s.gravity;
        s.vx *= 0.982;
        s.vy *= 0.982;

        const progress = s.life / s.maxLife;
        const alpha = Math.max(0, 1 - progress * progress);
        const r = s.size * (1 - progress * 0.4);

        ctx.fillStyle = s.color;
        ctx.globalAlpha = alpha * 0.26;
        ctx.beginPath();
        ctx.arc(s.x, s.y, r * 2.3, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;

        activeSparks.push(s);
      }
      sparksRef.current = activeSparks;
    };

    if (prefersReduced) {
      renderFrame(false);
    } else {
      const loop = () => {
        if (!document.hidden) {
          renderFrame(true);
        }
        animId = window.requestAnimationFrame(loop);
      };
      animId = window.requestAnimationFrame(loop);
    }

    return () => {
      window.cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <>
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        <div className="absolute -top-24 left-[8%] h-[75vh] w-64 -rotate-12 bg-gradient-to-b from-[#F47900]/16 via-[#F47900]/5 to-transparent blur-3xl animate-pulse" />
        <div className="absolute -top-24 right-[10%] h-[75vh] w-64 rotate-12 bg-gradient-to-b from-[#FFD700]/16 via-[#FFD700]/5 to-transparent blur-3xl animate-pulse" />
        <div className="absolute -top-20 left-1/2 h-[65vh] w-80 -translate-x-1/2 bg-gradient-to-b from-[#0F3824]/35 via-[#FFD700]/6 to-transparent blur-3xl" />
      </div>
      <canvas
        ref={canvasRef}
        data-testid="winter-canvas"
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[45]"
      />
    </>
  );
});
