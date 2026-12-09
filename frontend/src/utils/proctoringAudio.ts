import type React from 'react';

type WebkitWindow = Window & {
  webkitAudioContext?: typeof AudioContext;
};

function getOrCreateAudioContext(
  ctxRef: React.MutableRefObject<AudioContext | null>,
): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (ctxRef.current && ctxRef.current.state !== 'closed') {
    return ctxRef.current;
  }
  const AudioCtx =
    window.AudioContext || (window as WebkitWindow).webkitAudioContext;
  if (!AudioCtx) return null;
  try {
    ctxRef.current = new AudioCtx();
    return ctxRef.current;
  } catch {
    return null;
  }
}

export function unlockProctoringAudio(
  ctxRef: React.MutableRefObject<AudioContext | null>,
): void {
  const ctx = getOrCreateAudioContext(ctxRef);
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
}

/**
 * Plays a crisp, subtle two-tone alert chime synthesized with Web Audio API
 * (zero external MP3 assets required).
 */
export function playViolationChime(
  ctxRef: React.MutableRefObject<AudioContext | null>,
): void {
  const ctx = getOrCreateAudioContext(ctxRef);
  if (!ctx) return;

  const scheduleNotes = () => {
    try {
      const now = ctx.currentTime;
      const tones = [
        { freq: 880, start: 0, duration: 0.12 },
        { freq: 1174.66, start: 0.13, duration: 0.18 },
      ];

      for (const tone of tones) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(tone.freq, now + tone.start);

        gain.gain.setValueAtTime(0.0001, now + tone.start);
        gain.gain.exponentialRampToValueAtTime(0.14, now + tone.start + 0.02);
        gain.gain.exponentialRampToValueAtTime(
          0.0001,
          now + tone.start + tone.duration,
        );

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + tone.start);
        osc.stop(now + tone.start + tone.duration + 0.01);
      }
    } catch {
      // Ignore transient Web Audio scheduling errors
    }
  };

  if (ctx.state === 'suspended') {
    ctx
      .resume()
      .then(scheduleNotes)
      .catch(() => {});
  } else {
    scheduleNotes();
  }
}

export function closeProctoringAudio(
  ctxRef: React.MutableRefObject<AudioContext | null>,
): void {
  const ctx = ctxRef.current;
  ctxRef.current = null;
  if (ctx && ctx.state !== 'closed') {
    ctx.close().catch(() => {});
  }
}
