import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';

const YOUTUBE_VIDEO_ID = 'iDUdaLj0PHc';

export interface BackgroundMusicHandle {
  ensurePlaying: () => void;
  toggleMute: () => void;
}

interface BackgroundMusicPlayerProps {
  onStatusChange?: (status: { isPlaying: boolean; isMuted: boolean }) => void;
}

interface YTPlayerInstance {
  playVideo: () => void;
  pauseVideo: () => void;
  mute: () => void;
  unMute: () => void;
  isMuted: () => boolean;
  setVolume: (volume: number) => void;
  getPlayerState: () => number;
  destroy: () => void;
}

declare global {
  interface Window {
    YT?: {
      Player: new (
        element: HTMLElement | string,
        options: {
          videoId: string;
          width?: number;
          height?: number;
          playerVars?: Record<string, string | number>;
          events?: {
            onReady?: (event: { target: YTPlayerInstance }) => void;
            onStateChange?: (event: { data: number; target: YTPlayerInstance }) => void;
            onError?: () => void;
          };
        }
      ) => YTPlayerInstance;
      PlayerState?: {
        ENDED: number;
        PLAYING: number;
        PAUSED: number;
      };
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

export const BackgroundMusicPlayer = forwardRef<BackgroundMusicHandle, BackgroundMusicPlayerProps>(
  function BackgroundMusicPlayer({ onStatusChange }, ref) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const playerRef = useRef<YTPlayerInstance | null>(null);
    const readyRef = useRef(false);
    const userExplicitlyMutedRef = useRef(false);
    const wantPlayAfterReadyRef = useRef(false);
    const statusCallbackRef = useRef(onStatusChange);
    statusCallbackRef.current = onStatusChange;

    const emitStatus = (isPlaying: boolean, isMuted: boolean) => {
      statusCallbackRef.current?.({ isPlaying, isMuted });
    };

    const startUnmutedPlayback = () => {
      const player = playerRef.current;
      if (!player || !readyRef.current) {
        wantPlayAfterReadyRef.current = true;
        return;
      }
      if (userExplicitlyMutedRef.current) return;

      try {
        player.unMute();
        player.setVolume(65);
        player.playVideo();
        emitStatus(true, false);
      } catch {
        // Browser may require gesture; handled by subsequent gesture
      }
    };

    useImperativeHandle(ref, () => ({
      ensurePlaying: () => {
        if (!userExplicitlyMutedRef.current) {
          startUnmutedPlayback();
        }
      },
      toggleMute: () => {
        const player = playerRef.current;
        if (!player || !readyRef.current) {
          userExplicitlyMutedRef.current = !userExplicitlyMutedRef.current;
          if (!userExplicitlyMutedRef.current) {
            wantPlayAfterReadyRef.current = true;
          }
          emitStatus(!userExplicitlyMutedRef.current, userExplicitlyMutedRef.current);
          return;
        }

        try {
          const currentlyMuted = player.isMuted();
          const state = player.getPlayerState();
          const currentlyPlaying = state === 1;

          if (!currentlyMuted && currentlyPlaying) {
            userExplicitlyMutedRef.current = true;
            player.mute();
            player.pauseVideo();
            emitStatus(false, true);
          } else {
            userExplicitlyMutedRef.current = false;
            player.unMute();
            player.setVolume(65);
            player.playVideo();
            emitStatus(true, false);
          }
        } catch {
          // Ignore YT player errors in restricted sandboxes
        }
      },
    }));

    useEffect(() => {
      let disposed = false;

      const initPlayer = () => {
        if (disposed || !containerRef.current || !window.YT?.Player || playerRef.current) {
          return;
        }

        try {
          playerRef.current = new window.YT.Player(containerRef.current, {
            videoId: YOUTUBE_VIDEO_ID,
            width: 1,
            height: 1,
            playerVars: {
              autoplay: 1,
              controls: 0,
              disablekb: 1,
              fs: 0,
              iv_load_policy: 3,
              loop: 1,
              modestbranding: 1,
              playlist: YOUTUBE_VIDEO_ID,
              playsinline: 1,
              rel: 0,
              origin: window.location.origin,
            },
            events: {
              onReady: (event) => {
                if (disposed) return;
                readyRef.current = true;
                try {
                  event.target.setVolume(65);
                  if (wantPlayAfterReadyRef.current && !userExplicitlyMutedRef.current) {
                    event.target.unMute();
                    event.target.playVideo();
                    emitStatus(true, false);
                  }
                } catch {
                  // Await user gesture
                }
              },
              onStateChange: (event) => {
                if (disposed) return;
                // 0 = ENDED, 1 = PLAYING, 2 = PAUSED
                if (event.data === 0 && !userExplicitlyMutedRef.current) {
                  try {
                    event.target.playVideo();
                  } catch {
                    // Ignore
                  }
                } else if (event.data === 1) {
                  let muted = false;
                  try {
                    muted = event.target.isMuted();
                  } catch {
                    muted = false;
                  }
                  emitStatus(true, muted);
                } else if (event.data === 2) {
                  emitStatus(false, userExplicitlyMutedRef.current);
                }
              },
              onError: () => {
                emitStatus(false, true);
              },
            },
          });
        } catch {
          // Ignore if YT iframe API cannot initialize
        }
      };

      if (window.YT?.Player) {
        initPlayer();
      } else {
        const prevCallback = window.onYouTubeIframeAPIReady;
        window.onYouTubeIframeAPIReady = () => {
          prevCallback?.();
          initPlayer();
        };

        const existingScript = document.querySelector<HTMLScriptElement>(
          'script[src="https://www.youtube.com/iframe_api"]'
        );
        if (!existingScript) {
          const script = document.createElement('script');
          script.src = 'https://www.youtube.com/iframe_api';
          script.async = true;
          document.head.appendChild(script);
        }
      }

      return () => {
        disposed = true;
        try {
          playerRef.current?.destroy();
        } catch {
          // Ignore
        }
        playerRef.current = null;
        readyRef.current = false;
      };
    }, []);

    return (
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -bottom-16 -left-16 h-1 w-1 overflow-hidden opacity-0"
      >
        <div ref={containerRef} />
      </div>
    );
  }
);
