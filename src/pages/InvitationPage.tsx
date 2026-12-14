import { useCallback, useEffect, useRef, useState, type TouchEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Lock,
  MapPin,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { EventSettings, Guest } from '../types';
import { getOrCreateDeviceToken } from '../utils/deviceToken';
import { formatMongolianEventDate } from '../utils/countdown';
import {
  INVITATION_SCENES,
  getNextSceneIndex,
  getPrevSceneIndex,
  isFirstScene,
  isLastScene,
  shouldAutoAdvanceScene,
} from '../utils/sceneTransitions';
import { WinterWonderlandCanvas, type WinterCanvasHandle } from '../components/WinterWonderlandCanvas';
import { BackgroundMusicPlayer, type BackgroundMusicHandle } from '../components/BackgroundMusicPlayer';
import { CompanyLogoMedallion, MountainHorizonBackdrop } from '../components/CompanyCrests';
import { OrbitingLogos } from '../components/OrbitingLogos';
import { GrandIntroOverlay } from '../components/GrandIntroOverlay';
import { CountdownDisplay } from '../components/CountdownDisplay';
import { RsvpSection } from '../components/RsvpSection';
import { LocationMapSection } from '../components/LocationMapSection';

interface InvitationPageProps {
  slug: string | null;
  autostart: boolean;
  onNavigateToSlug: (slug: string) => void;
}

type LoadState =
  | { kind: 'loading' }
  | { kind: 'locked'; error: string }
  | { kind: 'not_found'; error: string }
  | { kind: 'ready'; guest: Guest | null; settings: EventSettings };

const SLIDE_VARIANTS = {
  enter: (direction: number) => ({
    opacity: 0,
    x: direction >= 0 ? 64 : -64,
    scale: 0.97,
  }),
  center: {
    opacity: 1,
    x: 0,
    scale: 1,
    transition: {
      duration: 0.6,
      ease: [0.16, 1, 0.3, 1] as const,
    },
  },
  exit: (direction: number) => ({
    opacity: 0,
    x: direction >= 0 ? -64 : 64,
    scale: 1.02,
    transition: {
      duration: 0.42,
      ease: [0.16, 1, 0.3, 1] as const,
    },
  }),
};

export function InvitationPage({ slug, autostart, onNavigateToSlug }: InvitationPageProps) {
  const canvasRef = useRef<WinterCanvasHandle | null>(null);
  const musicRef = useRef<BackgroundMusicHandle | null>(null);
  const touchStartXRef = useRef<number | null>(null);

  const [deviceToken] = useState(() => getOrCreateDeviceToken());
  const [state, setState] = useState<LoadState>({ kind: 'loading' });
  const [showIntro, setShowIntro] = useState(!autostart);

  const [sceneIndex, setSceneIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const [isAutoPlay, setIsAutoPlay] = useState(true);
  const [isInteractionPaused, setIsInteractionPaused] = useState(false);
  const [isAcknowledged, setIsAcknowledged] = useState(false);
  const [musicStatus, setMusicStatus] = useState({ isPlaying: false, isMuted: false });

  useEffect(() => {
    let cancelled = false;
    setState({ kind: 'loading' });

    const load = async () => {
      try {
        if (!slug) {
          const res = await fetch('/api/event');
          const data = await res.json();
          if (!res.ok) {
            if (!cancelled) setState({ kind: 'not_found', error: data.error || 'Мэдээлэл олдсонгүй.' });
            return;
          }
          if (!cancelled) {
            setState({ kind: 'ready', guest: null, settings: data.settings as EventSettings });
          }
          return;
        }

        const res = await fetch(
          `/api/invite/${encodeURIComponent(slug)}?deviceToken=${encodeURIComponent(deviceToken)}`
        );
        const data = await res.json();

        if (res.status === 403 && data.locked) {
          if (!cancelled) {
            setState({
              kind: 'locked',
              error: data.error || 'Энэхүү урилга өөр төхөөрөмж дээр аль хэдийн идэвхжсэн байна',
            });
          }
          return;
        }

        if (!res.ok) {
          if (!cancelled) {
            setState({ kind: 'not_found', error: data.error || 'Урилга олдсонгүй.' });
          }
          return;
        }

        if (!cancelled) {
          setState({
            kind: 'ready',
            guest: data.guest as Guest,
            settings: data.settings as EventSettings,
          });
        }
      } catch {
        if (!cancelled) {
          setState({ kind: 'not_found', error: 'Сервертэй холбогдоход алдаа гарлаа.' });
        }
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [slug, deviceToken]);

  const goToScene = useCallback(
    (targetIdx: number, dir?: number) => {
      const clamped = Math.max(0, Math.min(INVITATION_SCENES.length - 1, targetIdx));
      setDirection(dir ?? (clamped >= sceneIndex ? 1 : -1));
      setSceneIndex(clamped);
      if (!isLastScene(clamped)) {
        setIsAcknowledged(false);
      }
    },
    [sceneIndex]
  );

  const handleNextScene = useCallback(() => {
    setSceneIndex((prev) => {
      const next = getNextSceneIndex(prev);
      if (next !== prev) {
        setDirection(1);
      }
      return next;
    });
  }, []);

  const handlePrevScene = useCallback(() => {
    setSceneIndex((prev) => {
      const next = getPrevSceneIndex(prev);
      if (next !== prev) {
        setDirection(-1);
        setIsAcknowledged(false);
      }
      return next;
    });
  }, []);

  // Unlock YouTube background music on the first user interaction
  useEffect(() => {
    if (state.kind !== 'ready') return;
    const unlockMusic = (event: Event) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest('[data-testid="music-toggle-btn"]')) {
        return;
      }
      musicRef.current?.ensurePlaying();
    };
    window.addEventListener('pointerdown', unlockMusic, { once: true, passive: true });
    window.addEventListener('keydown', unlockMusic, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlockMusic);
      window.removeEventListener('keydown', unlockMusic);
    };
  }, [state.kind]);

  // Automatic cinematic slide progression (stops permanently on the last slide)
  const autoAdvanceActive =
    state.kind === 'ready' &&
    !showIntro &&
    shouldAutoAdvanceScene(sceneIndex, isAutoPlay, isInteractionPaused);

  useEffect(() => {
    if (!autoAdvanceActive) return;
    const durationMs = INVITATION_SCENES[sceneIndex]?.autoAdvanceMs;
    if (!durationMs) return;

    const timer = window.setTimeout(() => {
      setDirection(1);
      setSceneIndex((prev) => getNextSceneIndex(prev));
    }, durationMs);

    return () => window.clearTimeout(timer);
  }, [autoAdvanceActive, sceneIndex]);

  // Keyboard ArrowLeft / ArrowRight navigation (non-looping)
  useEffect(() => {
    if (state.kind !== 'ready' || showIntro) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (e.key === 'ArrowRight') {
        handleNextScene();
      } else if (e.key === 'ArrowLeft') {
        handlePrevScene();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [state.kind, showIntro, handleNextScene, handlePrevScene]);

  const handleMergeBurst = useCallback(() => {
    canvasRef.current?.triggerGoldBurst(0.5, 0.4);
  }, []);

  const handleFireworks = useCallback(() => {
    canvasRef.current?.triggerFireworks();
  }, []);

  const handleReplayIntro = () => {
    setShowIntro(true);
    setIsAcknowledged(false);
    setIsAutoPlay(true);
    goToScene(0, -1);
  };

  const handleAcknowledgeLastSlide = () => {
    setIsAcknowledged(true);
    setIsAutoPlay(false);
    musicRef.current?.ensurePlaying();
  };

  const handleTouchStart = (e: TouchEvent<HTMLElement>) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: TouchEvent<HTMLElement>) => {
    if (touchStartXRef.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
    const deltaX = endX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(deltaX) > 55) {
      if (deltaX < 0) handleNextScene();
      else handlePrevScene();
    }
  };

  if (state.kind === 'loading') {
    return (
      <div className="relative flex min-h-screen items-center justify-center bg-[#060A08] px-6">
        <WinterWonderlandCanvas ref={canvasRef} />
        <div className="relative z-30 flex flex-col items-center gap-4 text-center">
          <div className="h-12 w-12 animate-spin rounded-full border-2 border-[#FFD700]/25 border-t-[#FFD700]" />
          <p className="text-sm text-[#F5C451]">Алтан урилгыг бэлтгэж байна...</p>
        </div>
      </div>
    );
  }

  if (state.kind === 'locked') {
    return (
      <div className="relative flex min-h-screen items-center justify-center bg-[radial-gradient(circle_at_50%_30%,rgba(15,56,36,0.45)_0%,#060A08_75%)] px-6 py-12">
        <WinterWonderlandCanvas ref={canvasRef} />
        <MountainHorizonBackdrop />
        <main className="luxury-glass relative z-30 w-full max-w-lg rounded-2xl p-8 text-center sm:p-10">
          <div className="mb-6 flex items-center justify-center gap-4">
            <CompanyLogoMedallion company="uuls" size="sm" />
            <CompanyLogoMedallion company="sharnarst" size="sm" />
          </div>
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-[#F47900]/50 bg-[#F47900]/10 text-[#F47900]">
            <Lock className="h-6 w-6" />
          </div>
          <h1 className="font-display mt-5 text-2xl font-semibold text-[#FFD700] sm:text-3xl text-balance">
            {state.error}
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-white/75">
            Урилгын аюулгүй байдлыг хангах үүднээс нэг урилга зөвхөн анх нээсэн нэг төхөөрөмж дээр идэвхждэг. Хэрэв та утсаа сольсон бол зохион байгуулагчид хандаж түгжээг тайлуулна уу.
          </p>
        </main>
      </div>
    );
  }

  if (state.kind === 'not_found') {
    return (
      <div className="relative flex min-h-screen items-center justify-center bg-[#060A08] px-6 py-12">
        <WinterWonderlandCanvas ref={canvasRef} />
        <main className="luxury-glass relative z-30 w-full max-w-lg rounded-2xl p-8 text-center sm:p-10">
          <h1 className="font-display text-3xl font-semibold text-[#FFD700]">Урилга олдсонгүй</h1>
          <p className="mt-3 text-sm text-white/75">{state.error}</p>
          <a href="/" className="uiverse-gold-btn mt-6">
            <span className="uiverse-gold-btn-inner px-6 py-2.5 text-sm font-semibold text-[#FFD700]">
              Нүүр хуудас руу буцах
            </span>
          </a>
        </main>
      </div>
    );
  }

  const { guest, settings } = state;
  const activeScene = INVITATION_SCENES[sceneIndex];
  const atFirstScene = isFirstScene(sceneIndex);
  const atLastScene = isLastScene(sceneIndex);
  const musicActive = musicStatus.isPlaying && !musicStatus.isMuted;

  return (
    <div
      data-testid="invitation-root"
      data-scene={activeScene.id}
      data-acknowledged={isAcknowledged ? 'true' : 'false'}
      className="relative flex h-[100dvh] flex-col overflow-hidden bg-[radial-gradient(ellipse_at_top,rgba(15,56,36,0.52)_0%,#060A08_68%)] text-white"
    >
      <WinterWonderlandCanvas ref={canvasRef} />
      <BackgroundMusicPlayer ref={musicRef} onStatusChange={setMusicStatus} />
      <MountainHorizonBackdrop />

      <AnimatePresence>
        {showIntro && (
          <GrandIntroOverlay
            motto={settings.typewriter_motto}
            guestName={guest?.name}
            onBurst={handleMergeBurst}
            onComplete={() => {
              setShowIntro(false);
              musicRef.current?.ensurePlaying();
            }}
          />
        )}
      </AnimatePresence>

      {/* 3-Slide Cinematic Stage (Full-bleed without top navbar) */}
      <main
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        onMouseEnter={() => setIsInteractionPaused(true)}
        onMouseLeave={() => setIsInteractionPaused(false)}
        className="relative z-10 flex-1 overflow-y-auto overflow-x-hidden"
      >
        <div className="relative mx-auto flex min-h-full max-w-6xl items-center justify-center px-4 py-6 sm:px-6 sm:py-8">
          <AnimatePresence mode="popLayout" initial={false} custom={direction}>
            {/* SLIDE 1: 3D Orbiting Logos + Greeting + Title + Motto (No countdown here) */}
            {activeScene.id === 'hero' && (
              <motion.section
                key="scene-hero"
                custom={direction}
                variants={SLIDE_VARIANTS}
                initial="enter"
                animate="center"
                exit="exit"
                className="flex w-full flex-col items-center text-center"
              >
                <div className="animate-gentle-float flex w-full justify-center">
                  <OrbitingLogos mode="stage" size="md" />
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-xs font-medium text-[#F5C451]/90 sm:text-sm">
                  <span>{guest ? guest.company : 'Уулс Заамар ба Шар Нарст ХХК'}</span>
                  <span aria-hidden="true" className="text-[#F47900]">
                    ·
                  </span>
                  <span>{guest ? 'Хүндэт зочин' : 'Хамтарсан Шинэ Жилийн Баяр'}</span>
                </div>

                <p
                  data-testid="personalized-greeting"
                  className="mt-3 text-base font-medium text-white/95 sm:text-2xl"
                >
                  Эрхэм хүндэт{' '}
                  <span className="font-semibold text-[#FFD700]">
                    {guest ? guest.name : 'зочин'}
                  </span>{' '}
                  таныг урьж байна...
                </p>

                <h1
                  className="font-display gold-foil-text mt-3 max-w-3xl font-bold leading-[1.08] tracking-tight text-balance"
                  style={{ fontSize: 'clamp(2rem, 4.6vw, 3.85rem)' }}
                >
                  {settings.title}
                </h1>

                <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#FFF3B0]/85 sm:text-lg">
                  “{settings.typewriter_motto}”
                </p>

                <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => goToScene(1)}
                    className="uiverse-gold-btn"
                  >
                    <span className="uiverse-gold-btn-inner px-6 py-3 text-sm font-semibold text-[#FFD700] whitespace-nowrap shrink-0">
                      <span>Захирлын урилгын үг унших</span>
                      <ChevronRight className="h-4 w-4 text-[#F47900]" />
                    </span>
                  </button>
                </div>
              </motion.section>
            )}

            {/* SLIDE 2 (Middle Slide): Director's Invitation Message */}
            {activeScene.id === 'director_message' && (
              <motion.section
                key="scene-director-message"
                custom={direction}
                variants={SLIDE_VARIANTS}
                initial="enter"
                animate="center"
                exit="exit"
                className="mx-auto w-full max-w-3xl space-y-6 text-center"
              >
                <div className="flex items-center justify-center gap-4">
                  <CompanyLogoMedallion company="uuls" size="sm" />
                  <span className="h-px w-10 bg-gradient-to-r from-[#F47900]/60 to-[#FFD700]/60" />
                  <CompanyLogoMedallion company="sharnarst" size="sm" />
                </div>

                <div>
                  <p className="text-xs font-medium tracking-wider text-[#F5C451]">
                    Хүндэтгэлийн урилга
                  </p>
                  <h2 className="font-display mt-1.5 text-3xl font-semibold text-white sm:text-5xl">
                    Захирлын урилгын үг
                  </h2>
                </div>

                <article className="luxury-glass relative overflow-hidden rounded-2xl px-6 py-8 text-left sm:px-10 sm:py-10">
                  <span
                    aria-hidden="true"
                    className="font-display pointer-events-none absolute left-5 top-2 select-none text-7xl leading-none text-[#FFD700]/20"
                  >
                    “
                  </span>
                  <blockquote className="relative z-10 text-base leading-relaxed text-white/92 sm:text-xl sm:leading-relaxed">
                    {settings.ceo_message}
                  </blockquote>

                  <div className="mt-7 flex flex-col items-start justify-between gap-2 border-t border-[#FFD700]/20 pt-5 sm:flex-row sm:items-center">
                    <div>
                      <p className="text-xs font-medium text-[#F5C451]">Хүндэтгэсэн,</p>
                      <p className="font-display mt-0.5 text-xl font-semibold text-[#FFD700] sm:text-2xl">
                        {settings.ceo_name}
                      </p>
                    </div>
                    <span className="text-xs text-white/60">Уулс Заамар × Шар Нарст ХХК</span>
                  </div>
                </article>

                <div className="flex justify-center pt-1">
                  <button
                    type="button"
                    onClick={() => goToScene(2)}
                    className="uiverse-gold-btn"
                  >
                    <span className="uiverse-gold-btn-inner px-6 py-3 text-sm font-semibold text-[#FFD700] whitespace-nowrap shrink-0">
                      <span>Байршил, цаг ба оролцоо</span>
                      <ChevronRight className="h-4 w-4 text-[#F47900]" />
                    </span>
                  </button>
                </div>
              </motion.section>
            )}

            {/* SLIDE 3 (Last Slide): RSVP + Location + Event Details + Countdown at the very end */}
            {activeScene.id === 'details_location' && (
              <motion.section
                key="scene-details-location"
                custom={direction}
                variants={SLIDE_VARIANTS}
                initial="enter"
                animate="center"
                exit="exit"
                className="w-full space-y-5"
              >
                {/* Row 1: RSVP (if guest) & Google Maps Location */}
                <div
                  className={
                    guest
                      ? 'grid grid-cols-1 items-stretch gap-5 lg:grid-cols-2'
                      : 'mx-auto max-w-4xl'
                  }
                >
                  {guest && (
                    <div className="flex flex-col justify-center">
                      <RsvpSection
                        guest={guest}
                        deviceToken={deviceToken}
                        onRsvpSuccess={(updatedGuest) => {
                          setState((prev) =>
                            prev.kind === 'ready' ? { ...prev, guest: updatedGuest } : prev
                          );
                        }}
                        onFireworks={handleFireworks}
                        onOpenCode={onNavigateToSlug}
                      />
                    </div>
                  )}

                  <div className="flex flex-col justify-center">
                    <LocationMapSection
                      venueName={settings.venue_name}
                      googleMapsUrl={settings.google_maps_url}
                    />
                  </div>
                </div>

                {/* Row 2: Date & Time, Venue, and Dress Code Summary */}
                <div className="luxury-glass grid grid-cols-1 gap-4 rounded-2xl p-5 md:grid-cols-3">
                  <div>
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#FFD700]">
                      <Calendar className="h-3.5 w-3.5 shrink-0 text-[#F47900]" />
                      <span>Огноо ба цаг</span>
                    </div>
                    <p className="mt-1.5 text-sm font-medium text-white">
                      {formatMongolianEventDate(settings.event_date)}
                    </p>
                  </div>

                  <div className="border-t border-white/10 pt-3.5 md:border-l md:border-t-0 md:pl-5 md:pt-0">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#FFD700]">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-[#F47900]" />
                      <span>Зохион байгуулагдах газар</span>
                    </div>
                    <p className="mt-1.5 text-sm font-medium text-white">
                      {settings.venue_name}
                    </p>
                  </div>

                  <div className="border-t border-white/10 pt-3.5 md:border-l md:border-t-0 md:pl-5 md:pt-0">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#FFD700]">
                      <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#F47900]" />
                      <span>Хувцаслалтын код</span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-white/85 sm:text-sm">
                      {settings.dress_code}
                    </p>
                  </div>
                </div>

                {/* Row 3 (Very End): Event Countdown Timer */}
                <div className="luxury-glass rounded-2xl p-5 text-center sm:p-6">
                  <p className="text-xs font-medium text-[#F5C451]">
                    Арга хэмжээ эхлэх хүртэлх хугацаа · {formatMongolianEventDate(settings.event_date)}
                  </p>
                  <div className="mx-auto mt-3.5 max-w-xl">
                    <CountdownDisplay targetDate={settings.event_date} />
                  </div>
                </div>

                <div className="flex flex-col items-center justify-between gap-2 px-1 text-xs text-white/50 sm:flex-row">
                  <span>© 2026 Уулс Заамар × Шар Нарст ХХК</span>
                  <a href="/admin" className="transition-colors hover:text-[#FFD700]">
                    Зохион байгуулагчийн хэсэг
                  </a>
                </div>
              </motion.section>
            )}
          </AnimatePresence>
        </div>
      </main>

      {/* Bottom Cinematic Scene Control Dock */}
      <footer className="relative z-30 shrink-0 border-t border-[#FFD700]/15 bg-[#060A08]/88 backdrop-blur-md">
        {autoAdvanceActive && INVITATION_SCENES[sceneIndex].autoAdvanceMs && (
          <div className="h-[2px] w-full bg-white/10">
            <div
              key={`progress-${sceneIndex}-${isAutoPlay}`}
              className="animate-scene-progress h-full bg-gradient-to-r from-[#F47900] via-[#FFD700] to-[#FFF3B0]"
              style={{
                animationDuration: `${INVITATION_SCENES[sceneIndex].autoAdvanceMs}ms`,
              }}
            />
          </div>
        )}

        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-3 py-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-6 sm:py-2.5">
          <div
            className="flex items-center justify-center gap-2 sm:order-2 sm:gap-2.5"
            role="tablist"
            aria-label="Үзэгдлийн шилжүүлэгч"
          >
            {INVITATION_SCENES.map((scene, idx) => {
              const active = idx === sceneIndex;
              return (
                <button
                  key={scene.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-label={`${idx + 1}. ${scene.label}`}
                  onClick={() => goToScene(idx)}
                  className={`h-2 rounded-full transition-all duration-300 ${
                    active
                      ? 'w-7 sm:w-8 bg-[#FFD700] shadow-[0_0_12px_rgba(255,215,0,0.6)]'
                      : 'w-2.5 bg-white/30 hover:bg-white/60'
                  }`}
                />
              );
            })}
          </div>

          <div className="flex w-full items-center justify-between gap-1.5 sm:contents">
            <button
              type="button"
              onClick={handlePrevScene}
              disabled={atFirstScene}
              aria-label="Өмнөх слайд"
              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-white/15 bg-white/[0.03] px-2.5 py-1.5 text-xs font-medium text-white/85 transition-colors hover:border-[#FFD700]/50 hover:text-[#FFD700] disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:border-white/15 disabled:hover:text-white/85 whitespace-nowrap shrink-0 sm:order-1 sm:min-h-[38px] sm:px-3"
            >
              <ChevronLeft className="h-4 w-4" />
              <span className="hidden sm:inline">Өмнөх</span>
            </button>

            <div className="flex items-center gap-1.5 sm:order-3 sm:gap-2 shrink-0">
              <button
                type="button"
                data-testid="music-toggle-btn"
                onClick={() => musicRef.current?.toggleMute()}
                aria-label={musicActive ? 'Арын хөгжим унтраах' : 'Арын хөгжим асаах'}
                aria-pressed={musicActive}
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 sm:min-h-[38px] ${
                  musicActive
                    ? 'border-[#FFD700]/45 bg-[#0F3824]/60 text-[#FFD700]'
                    : 'border-white/15 bg-white/[0.03] text-white/75 hover:border-[#FFD700]/50 hover:text-[#FFD700]'
                }`}
              >
                {musicActive ? (
                  <Volume2 className="h-3.5 w-3.5 text-[#FFD700]" />
                ) : (
                  <VolumeX className="h-3.5 w-3.5 text-white/65" />
                )}
                <span className="hidden md:inline">{musicActive ? 'Хөгжим' : 'Дуугүй'}</span>
              </button>

              <button
                type="button"
                onClick={handleReplayIntro}
                aria-label="Үзүүлбэрийг дахин үзэх"
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#FFD700]/30 bg-[#0F3824]/50 px-2.5 py-1.5 text-[11px] font-medium text-[#FFD700] transition-colors hover:border-[#FFD700] whitespace-nowrap shrink-0 sm:min-h-[38px] sm:text-xs"
              >
                <RotateCcw className="h-3.5 w-3.5 text-[#F47900]" />
                <span className="hidden min-[360px]:inline sm:hidden">Дахин үзэх</span>
                <span className="hidden sm:inline">Үзүүлбэрийг дахин үзэх</span>
              </button>

              {!atLastScene && (
                <button
                  type="button"
                  onClick={() => setIsAutoPlay((prev) => !prev)}
                  aria-label={isAutoPlay ? 'Автомат шилжилт зогсоох' : 'Автомат шилжилт тоглуулах'}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.03] px-2 py-1.5 text-xs font-medium text-white/80 transition-colors hover:border-[#FFD700]/50 hover:text-[#FFD700] whitespace-nowrap shrink-0 sm:min-h-[38px] sm:px-2.5"
                >
                  {isAutoPlay ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  <span className="hidden md:inline">{isAutoPlay ? 'Зогсоох' : 'Тоглуулах'}</span>
                </button>
              )}

              {atLastScene ? (
                <button
                  type="button"
                  data-testid="acknowledge-btn"
                  onClick={handleAcknowledgeLastSlide}
                  aria-pressed={isAcknowledged}
                  className={
                    isAcknowledged
                      ? 'inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#FFD700]/70 bg-[#0F3824] px-3 py-1.5 text-xs font-semibold text-[#FFD700] shadow-[0_0_20px_rgba(255,215,0,0.22)] whitespace-nowrap shrink-0 sm:min-h-[38px] sm:px-4'
                      : 'uiverse-gold-btn shrink-0'
                  }
                >
                  {isAcknowledged ? (
                    <>
                      <Check className="h-4 w-4 text-[#FFD700]" />
                      <span>Ойлголоо</span>
                    </>
                  ) : (
                    <span className="uiverse-gold-btn-inner min-h-[34px] px-3 py-1.5 text-xs font-semibold text-[#FFD700] whitespace-nowrap shrink-0 sm:min-h-[36px] sm:px-4">
                      <Check className="h-4 w-4 text-[#F47900]" />
                      <span>Ойлголоо</span>
                    </span>
                  )}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleNextScene}
                  className="uiverse-gold-btn shrink-0"
                >
                  <span className="uiverse-gold-btn-inner min-h-[34px] px-2.5 py-1.5 text-[11px] font-semibold text-[#FFD700] whitespace-nowrap shrink-0 sm:min-h-[36px] sm:px-4 sm:text-xs">
                    <span>Дараагийнх</span>
                    <ChevronRight className="h-4 w-4 text-[#F47900]" />
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
