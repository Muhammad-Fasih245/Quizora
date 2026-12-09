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
 * Plays a soft, warm two-note sine notification chime via Web Audio API
 * without harsh buzzing or external audio assets.
 */
export function playViolationChime(
  ctxRef: React.MutableRefObject<AudioContext | null>,
): void {
  const ctx = getOrCreateAudioContext(ctxRef);
  if (!ctx) return;

  const scheduleNotes = () => {
    try {
      const now = ctx.currentTime;
      const notes = [
        { freq: 523.25, start: 0, duration: 0.22 },
        { freq: 659.25, start: 0.14, duration: 0.28 },
      ];

      for (const note of notes) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(note.freq, now + note.start);

        gain.gain.setValueAtTime(0.0001, now + note.start);
        gain.gain.exponentialRampToValueAtTime(0.06, now + note.start + 0.04);
        gain.gain.exponentialRampToValueAtTime(
          0.0001,
          now + note.start + note.duration,
        );

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + note.start);
        osc.stop(now + note.start + note.duration + 0.02);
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
