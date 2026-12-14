import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import { OrbitingLogos } from './OrbitingLogos';

interface GrandIntroOverlayProps {
  motto: string;
  guestName?: string;
  onBurst?: () => void;
  onComplete: () => void;
}

type IntroPhase = 'orbiting' | 'merged' | 'typewriter' | 'ready';

export function GrandIntroOverlay({
  motto,
  guestName,
  onBurst,
  onComplete,
}: GrandIntroOverlayProps) {
  const [phase, setPhase] = useState<IntroPhase>('orbiting');
  const [typedLength, setTypedLength] = useState(0);

  useEffect(() => {
    const mergeTimer = window.setTimeout(() => {
      setPhase('merged');
      onBurst?.();
    }, 1100);

    const typeStartTimer = window.setTimeout(() => {
      setPhase('typewriter');
    }, 1650);

    return () => {
      window.clearTimeout(mergeTimer);
      window.clearTimeout(typeStartTimer);
    };
  }, [onBurst]);

  useEffect(() => {
    if (phase !== 'typewriter') return;
    if (typedLength >= motto.length) {
      const readyTimer = window.setTimeout(() => setPhase('ready'), 350);
      return () => window.clearTimeout(readyTimer);
    }
    const charTimer = window.setTimeout(() => {
      setTypedLength((prev) => prev + 1);
    }, 40);
    return () => window.clearTimeout(charTimer);
  }, [phase, typedLength, motto]);

  const showTyped = phase === 'typewriter' || phase === 'ready';
  const displayedMotto = showTyped ? motto.slice(0, typedLength) : '';

  return (
    <motion.div
      data-testid="grand-intro-overlay"
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.65, ease: [0.16, 1, 0.3, 1] } }}
      className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-[#060A08] px-6 text-center"
    >
      {/* Inner emerald radial atmosphere over opaque base */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(15,56,36,0.65)_0%,transparent_72%)]"
      />

      {/* Skip action for quick access */}
      <button
        type="button"
        onClick={onComplete}
        className="absolute right-5 top-5 z-10 rounded-lg border border-[#FFD700]/25 bg-[#0A2E1C]/80 px-4 py-2 text-xs font-medium text-[#F5C451] transition-colors hover:border-[#FFD700]/60 hover:text-white focus-visible:outline-2 focus-visible:outline-[#FFD700] whitespace-nowrap shrink-0"
      >
        Алгасах
      </button>

      {/* Orbiting Logo Merge Stage */}
      <div className="relative z-10 flex flex-col items-center">
        <div className="relative flex items-center justify-center">
          {/* Shockwave Ring at Orbital Alignment */}
          <AnimatePresence>
            {phase !== 'orbiting' && (
              <motion.div
                initial={{ scale: 0.35, opacity: 0.95 }}
                animate={{ scale: 2.5, opacity: 0 }}
                transition={{ duration: 1.25, ease: 'easeOut' }}
                className="pointer-events-none absolute h-36 w-36 rounded-full border-2 border-[#FFD700]/80 shadow-[0_0_55px_rgba(255,215,0,0.7)]"
              />
            )}
          </AnimatePresence>

          <OrbitingLogos mode="intro" size="lg" />
        </div>

        {/* Company Titles */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={phase !== 'orbiting' ? { opacity: 1, y: 0 } : { opacity: 0, y: 10 }}
          transition={{ duration: 0.6 }}
          className="mt-4 flex items-center gap-3 text-xs font-medium tracking-wider text-[#F5C451]/90 sm:text-sm"
        >
          <span>Уулс Заамар</span>
          <span aria-hidden="true" className="text-[#F47900]">
            ×
          </span>
          <span>Шар Нарст ХХК</span>
        </motion.div>

        {/* Typewriter Motto */}
        <div className="mt-6 min-h-[5rem] max-w-2xl px-2">
          <h1 className="font-display text-2xl font-semibold leading-snug text-balance sm:text-4xl">
            <span className="gold-foil-text">{displayedMotto}</span>
            {phase === 'typewriter' && <span className="typewriter-caret" aria-hidden="true" />}
          </h1>
          {guestName && phase === 'ready' && (
            <motion.p
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="mt-4 text-sm text-white/80 sm:text-base"
            >
              Эрхэм хүндэт <span className="font-semibold text-[#FFD700]">{guestName}</span> таныг урьж байна
            </motion.p>
          )}
        </div>

        {/* Enter CTA */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={phase === 'ready' ? { opacity: 1, y: 0 } : { opacity: 0, y: 14 }}
          transition={{ duration: 0.45 }}
          className="mt-7"
        >
          <button
            type="button"
            onClick={onComplete}
            disabled={phase !== 'ready'}
            className="uiverse-gold-btn disabled:pointer-events-none"
          >
            <span className="uiverse-gold-btn-inner px-7 py-3.5 text-sm font-semibold text-[#FFD700] whitespace-nowrap shrink-0">
              <span>Урилга нээх</span>
              <ArrowRight className="h-4 w-4 text-[#F47900]" />
            </span>
          </button>
        </motion.div>
      </div>
    </motion.div>
  );
}
