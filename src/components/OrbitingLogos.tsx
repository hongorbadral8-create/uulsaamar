import { useEffect, useRef } from 'react';
import { Sparkles } from 'lucide-react';
import { CompanyLogoMedallion } from './CompanyCrests';

interface OrbitingLogosProps {
  mode: 'intro' | 'stage';
  size?: 'md' | 'lg';
}

/**
 * Renders the two company logos orbiting in true CSS 3D perspective space around a luminous
 * golden core, framed by tilted gyroscopic golden 3D orbital rings.
 */
export function OrbitingLogos({ mode, size = 'md' }: OrbitingLogosProps) {
  const leftRef = useRef<HTMLDivElement | null>(null);
  const rightRef = useRef<HTMLDivElement | null>(null);
  const ringOuterRef = useRef<HTMLDivElement | null>(null);
  const ringInnerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const radiusX = size === 'lg' ? 88 : 72;
    const radiusY = size === 'lg' ? 22 : 17;
    const radiusZ = size === 'lg' ? 90 : 72;

    if (prefersReduced) {
      if (leftRef.current) {
        leftRef.current.style.transform = `translate3d(${-radiusX}px, 0px, 0px) scale(1)`;
      }
      if (rightRef.current) {
        rightRef.current.style.transform = `translate3d(${radiusX}px, 0px, 0px) scale(1)`;
      }
      return;
    }

    let animId = 0;
    let prevLeftZ = '';
    let prevRightZ = '';
    const startTime = performance.now();

    const tick = (now: number) => {
      if (!document.hidden) {
        const elapsed = (now - startTime) / 1000;

        // Intro spirals inward rapidly from wide orbit then settles into smooth 3D orbit
        const introFactor = mode === 'intro' ? Math.max(0, 1 - elapsed / 1.15) : 0;
        const rx = radiusX + introFactor * 95;
        const ry = radiusY + introFactor * 26;
        const rz = radiusZ + introFactor * 50;
        const speed = mode === 'intro' ? 2.0 - (1 - introFactor) * 1.15 : 0.85;
        const angle = elapsed * speed;

        // Left logo 3D orbital coordinates
        const lx = -Math.cos(angle) * rx;
        const ly = Math.sin(angle) * ry;
        const lz = Math.sin(angle) * rz;
        const lTiltY = Math.sin(angle) * -22;
        const lTiltX = Math.cos(angle) * 8;
        const lScale = 0.82 + ((Math.sin(angle) + 1) / 2) * 0.3;
        const lOpacity = 0.72 + ((Math.sin(angle) + 1) / 2) * 0.28;

        // Right logo opposite 3D orbital coordinates
        const rxPos = Math.cos(angle) * rx;
        const ryPos = -Math.sin(angle) * ry;
        const rzPos = -Math.sin(angle) * rz;
        const rTiltY = Math.sin(angle) * 22;
        const rTiltX = -Math.cos(angle) * 8;
        const rScale = 0.82 + ((-Math.sin(angle) + 1) / 2) * 0.3;
        const rOpacity = 0.72 + ((-Math.sin(angle) + 1) / 2) * 0.28;

        if (leftRef.current) {
          leftRef.current.style.transform = `translate3d(${lx.toFixed(1)}px, ${ly.toFixed(1)}px, ${lz.toFixed(1)}px) rotateY(${lTiltY.toFixed(1)}deg) rotateX(${lTiltX.toFixed(1)}deg) scale(${lScale.toFixed(3)})`;
          leftRef.current.style.opacity = lOpacity.toFixed(2);
          const nextLZ = lz >= 0 ? '30' : '10';
          if (nextLZ !== prevLeftZ) {
            leftRef.current.style.zIndex = nextLZ;
            prevLeftZ = nextLZ;
          }
        }

        if (rightRef.current) {
          rightRef.current.style.transform = `translate3d(${rxPos.toFixed(1)}px, ${ryPos.toFixed(1)}px, ${rzPos.toFixed(1)}px) rotateY(${rTiltY.toFixed(1)}deg) rotateX(${rTiltX.toFixed(1)}deg) scale(${rScale.toFixed(3)})`;
          rightRef.current.style.opacity = rOpacity.toFixed(2);
          const nextRZ = rzPos >= 0 ? '30' : '10';
          if (nextRZ !== prevRightZ) {
            rightRef.current.style.zIndex = nextRZ;
            prevRightZ = nextRZ;
          }
        }

        if (ringOuterRef.current) {
          ringOuterRef.current.style.transform = `rotateX(68deg) rotateY(-12deg) rotateZ(${(elapsed * 32).toFixed(1)}deg)`;
        }
        if (ringInnerRef.current) {
          ringInnerRef.current.style.transform = `rotateX(64deg) rotateY(16deg) rotateZ(${(-elapsed * 46).toFixed(1)}deg)`;
        }
      }

      animId = window.requestAnimationFrame(tick);
    };

    animId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(animId);
  }, [mode, size]);

  const stageHeight = size === 'lg' ? 'h-44 sm:h-52' : 'h-36 sm:h-40';
  const ringOuterSize = size === 'lg' ? 'h-56 w-56 sm:h-64 sm:w-64' : 'h-44 w-44 sm:h-52 sm:w-52';
  const ringInnerSize = size === 'lg' ? 'h-40 w-40 sm:h-48 sm:w-48' : 'h-32 w-32 sm:h-36 sm:w-36';

  return (
    <div
      data-testid="orbiting-logos"
      className={`relative flex w-full max-w-sm items-center justify-center ${stageHeight}`}
      style={{ perspective: '950px', transformStyle: 'preserve-3d' }}
    >
      {/* Ambient Central Golden Halo */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute h-28 w-64 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(255,215,0,0.32)_0%,rgba(244,121,0,0.14)_45%,transparent_72%)] blur-md"
      />

      {/* Tilted 3D Gyroscopic Golden Orbital Rings */}
      <div
        ref={ringOuterRef}
        aria-hidden="true"
        className={`pointer-events-none absolute rounded-full border-2 border-dashed border-[#FFD700]/45 shadow-[0_0_24px_rgba(255,215,0,0.22)] ${ringOuterSize}`}
        style={{ transformStyle: 'preserve-3d' }}
      >
        <span className="absolute -top-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rounded-full bg-[#FFD700] shadow-[0_0_14px_#FFD700]" />
      </div>

      <div
        ref={ringInnerRef}
        aria-hidden="true"
        className={`pointer-events-none absolute rounded-full border border-[#F47900]/45 ${ringInnerSize}`}
        style={{ transformStyle: 'preserve-3d' }}
      >
        <span className="absolute -bottom-1 left-1/2 h-2 w-2 -translate-x-1/2 rounded-full bg-[#F47900] shadow-[0_0_10px_#F47900]" />
      </div>

      {/* Shared Golden Center Core */}
      <div
        aria-hidden="true"
        className="relative z-20 flex h-9 w-9 items-center justify-center rounded-full border border-[#FFD700]/75 bg-[#0A2E1C] text-[#FFD700] shadow-[0_0_28px_rgba(255,215,0,0.75)]"
      >
        <Sparkles className="h-4 w-4 animate-pulse" />
      </div>

      {/* 3D Orbiting Logo 1: Уулс Заамар */}
      <div
        ref={leftRef}
        className="absolute will-change-transform"
        style={{ transform: 'translate3d(-72px, 0px, 0px)', transformStyle: 'preserve-3d' }}
      >
        <CompanyLogoMedallion company="uuls" size={size} />
      </div>

      {/* 3D Orbiting Logo 2: Шар Нарст ХХК */}
      <div
        ref={rightRef}
        className="absolute will-change-transform"
        style={{ transform: 'translate3d(72px, 0px, 0px)', transformStyle: 'preserve-3d' }}
      >
        <CompanyLogoMedallion company="sharnarst" size={size} />
      </div>
    </div>
  );
}
