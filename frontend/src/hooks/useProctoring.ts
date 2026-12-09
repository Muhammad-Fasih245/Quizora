import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api/client';
import { AttemptStatus } from '../types';
import {
  closeProctoringAudio,
  playViolationChime,
  unlockProctoringAudio,
} from '../utils/proctoringAudio';

export type ProctoringAction =
  | 'TAB_SWITCH'
  | 'WINDOW_BLUR'
  | 'FULLSCREEN_EXIT'
  | 'PROLONGED_ABSENCE_5S'
  | 'PROLONGED_ABSENCE_10S';

export const PROGRESSIVE_COUNTDOWN_SECONDS = 10;

export async function requestExamFullscreen(): Promise<boolean> {
  try {
    if (
      typeof document !== 'undefined' &&
      !document.fullscreenElement &&
      typeof document.documentElement.requestFullscreen === 'function'
    ) {
      await document.documentElement.requestFullscreen();
      return true;
    }
    return Boolean(
      typeof document !== 'undefined' && document.fullscreenElement,
    );
  } catch {
    return false;
  }
}

export interface ViolationPayload {
  violation_count: number;
  threshold: number;
  thresholdReached: boolean;
  remainingStrikes: number;
  status: AttemptStatus;
  flagged: boolean;
  action_type: ProctoringAction;
}

interface UseProctoringOptions {
  attemptId: string | null;
  enabled: boolean;
  initialViolations?: number;
  autoFlagThreshold?: number;
  onViolation?: (payload: ViolationPayload) => void;
  onThresholdReached?: (payload: ViolationPayload) => void;
}

function formatEventLabel(actionType: ProctoringAction): string {
  switch (actionType) {
    case 'TAB_SWITCH':
      return 'Tab switch detected';
    case 'WINDOW_BLUR':
      return 'Window focus lost';
    case 'FULLSCREEN_EXIT':
      return 'Fullscreen mode exited';
    case 'PROLONGED_ABSENCE_5S':
      return 'Continuous absence reached 5s';
    case 'PROLONGED_ABSENCE_10S':
      return 'Continuous absence reached 10s';
  }
}

export function useProctoring({
  attemptId,
  enabled,
  initialViolations = 0,
  autoFlagThreshold = 3,
  onViolation,
  onThresholdReached,
}: UseProctoringOptions) {
  const [violationCount, setViolationCount] = useState(initialViolations);
  const [threshold, setThreshold] = useState(autoFlagThreshold);
  const [isFlagged, setIsFlagged] = useState(
    initialViolations >= autoFlagThreshold,
  );
  const [lastViolationType, setLastViolationType] =
    useState<ProctoringAction | null>(null);
  const [activeViolationReason, setActiveViolationReason] =
    useState<ProctoringAction | null>(null);
  const [warningBanner, setWarningBanner] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(
    () =>
      typeof document !== 'undefined' && Boolean(document.fullscreenElement),
  );
  const [isOutOfCompliance, setIsOutOfCompliance] = useState(false);
  const [secondsElapsed, setSecondsElapsed] = useState(0);

  const originalTitleRef = useRef<string>(
    typeof document !== 'undefined' && document.title
      ? document.title
      : 'Quizora',
  );
  const isOutRef = useRef(false);
  const lockedDownRef = useRef(false);
  const violationCountRef = useRef(initialViolations);
  const thresholdRef = useRef(autoFlagThreshold);
  const lastZeroSecondLogMsRef = useRef(0);
  const absenceStartMsRef = useRef(0);
  const fiveSecondLoggedRef = useRef(false);
  const tenSecondLoggedRef = useRef(false);
  const flashOddRef = useRef(false);
  const wasFullscreenRef = useRef<boolean>(
    typeof document !== 'undefined' && Boolean(document.fullscreenElement),
  );
  const countdownIntervalRef = useRef<number | null>(null);
  const audioIntervalRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const onViolationRef = useRef(onViolation);
  onViolationRef.current = onViolation;
  const onThresholdReachedRef = useRef(onThresholdReached);
  onThresholdReachedRef.current = onThresholdReached;

  const stopAlertLoops = useCallback(() => {
    if (countdownIntervalRef.current !== null) {
      window.clearInterval(countdownIntervalRef.current);
      countdownIntervalRef.current = null;
    }
    if (audioIntervalRef.current !== null) {
      window.clearInterval(audioIntervalRef.current);
      audioIntervalRef.current = null;
    }
    if (typeof document !== 'undefined' && originalTitleRef.current) {
      document.title = originalTitleRef.current;
    }
    isOutRef.current = false;
    setIsOutOfCompliance(false);
    setSecondsElapsed(0);
    setActiveViolationReason(null);
  }, []);

  useEffect(() => {
    thresholdRef.current = autoFlagThreshold;
    setThreshold(autoFlagThreshold);
    violationCountRef.current = initialViolations;
    setViolationCount(initialViolations);
    const alreadyExceeded = initialViolations >= autoFlagThreshold;
    setIsFlagged(alreadyExceeded);
    if (!enabled) {
      lockedDownRef.current = false;
      stopAlertLoops();
    }
  }, [initialViolations, autoFlagThreshold, enabled, stopAlertLoops]);

  const sendViolationLog = useCallback(
    async (eventType: ProctoringAction, elapsedOutsideSeconds: number) => {
      if (!enabled || !attemptId || lockedDownRef.current) return;

      setLastViolationType(eventType);

      try {
        const { data } = await api.post<{
          attempt_id: string;
          violation_count: number;
          threshold?: number;
          thresholdReached?: boolean;
          remainingStrikes?: number;
          status: AttemptStatus;
          flagged: boolean;
        }>('/proctoring/log', {
          attemptId,
          eventType,
          elapsedOutsideSeconds,
        });

        const effectiveThreshold = data.threshold ?? thresholdRef.current;
        thresholdRef.current = effectiveThreshold;
        violationCountRef.current = data.violation_count;

        const reached = Boolean(
          data.thresholdReached ||
            data.flagged ||
            data.violation_count >= effectiveThreshold,
        );
        const remainingStrikes =
          data.remainingStrikes ??
          Math.max(0, effectiveThreshold - data.violation_count);

        setThreshold(effectiveThreshold);
        setViolationCount(data.violation_count);
        setIsFlagged(reached);

        const label = formatEventLabel(eventType);
        setWarningBanner(
          reached
            ? `PROCTORING LOCKDOWN (${data.violation_count}/${effectiveThreshold}): ${label}. Maximum integrity violations reached — automatically submitting exam for review.`
            : `PROCTORING WARNING (${data.violation_count}/${effectiveThreshold}): ${label}. Return immediately to avoid additional strikes.`,
        );

        const payload: ViolationPayload = {
          violation_count: data.violation_count,
          threshold: effectiveThreshold,
          thresholdReached: reached,
          remainingStrikes,
          status: data.status,
          flagged: reached,
          action_type: eventType,
        };

        onViolationRef.current?.(payload);

        if (reached && !lockedDownRef.current) {
          lockedDownRef.current = true;
          stopAlertLoops();
          onThresholdReachedRef.current?.(payload);
        }
      } catch {
        // Ignore network errors if attempt already submitted
      }
    },
    [attemptId, enabled, stopAlertLoops],
  );

  const enterOutOfCompliance = useCallback(
    (eventType: ProctoringAction) => {
      if (!enabled || !attemptId || lockedDownRef.current) return;

      if (isOutRef.current) {
        if (eventType === 'TAB_SWITCH' || eventType === 'FULLSCREEN_EXIT') {
          setActiveViolationReason(eventType);
        }
        return;
      }

      const now = Date.now();
      // 500ms deduplication lock prevents simultaneous blur + visibilitychange from double-counting
      if (now - lastZeroSecondLogMsRef.current < 500) {
        return;
      }
      lastZeroSecondLogMsRef.current = now;

      isOutRef.current = true;
      absenceStartMsRef.current = now;
      fiveSecondLoggedRef.current = false;
      tenSecondLoggedRef.current = false;
      flashOddRef.current = false;

      setIsOutOfCompliance(true);
      setActiveViolationReason(eventType);
      setSecondsElapsed(0);

      if (
        typeof document !== 'undefined' &&
        !document.title.includes('RETURN TO EXAM') &&
        !document.title.includes('EXAM LOCKING SOON')
      ) {
        originalTitleRef.current = document.title || 'Quizora';
      }

      if (typeof document !== 'undefined') {
        document.title = `⚠️ (${PROGRESSIVE_COUNTDOWN_SECONDS}s) RETURN TO EXAM`;
      }

      // Immediate chime at 0s + repeating 2.5s Web Audio alert cue
      playViolationChime(audioCtxRef);
      audioIntervalRef.current = window.setInterval(() => {
        if (!isOutRef.current || lockedDownRef.current) return;
        playViolationChime(audioCtxRef);
      }, 2500);

      // Immediate 0s strike log
      void sendViolationLog(eventType, 0);

      // Progressive 1-second timer handling title flashing + 5s & 10s violation ticks
      countdownIntervalRef.current = window.setInterval(() => {
        if (!isOutRef.current || lockedDownRef.current) return;

        const elapsed = Math.min(
          PROGRESSIVE_COUNTDOWN_SECONDS,
          Math.floor((Date.now() - absenceStartMsRef.current) / 1000),
        );
        const remaining = Math.max(0, PROGRESSIVE_COUNTDOWN_SECONDS - elapsed);

        setSecondsElapsed(elapsed);

        flashOddRef.current = !flashOddRef.current;
        if (typeof document !== 'undefined') {
          document.title = flashOddRef.current
            ? `🚨 (${remaining}s) EXAM LOCKING SOON`
            : `⚠️ (${remaining}s) RETURN TO EXAM`;
        }

        if (
          elapsed >= 5 &&
          !fiveSecondLoggedRef.current &&
          !lockedDownRef.current &&
          violationCountRef.current < thresholdRef.current
        ) {
          fiveSecondLoggedRef.current = true;
          void sendViolationLog('PROLONGED_ABSENCE_5S', 5);
        }

        if (
          elapsed >= 10 &&
          !tenSecondLoggedRef.current &&
          !lockedDownRef.current &&
          violationCountRef.current < thresholdRef.current
        ) {
          tenSecondLoggedRef.current = true;
          void sendViolationLog('PROLONGED_ABSENCE_10S', 10);
        }
      }, 1000);
    },
    [attemptId, enabled, sendViolationLog],
  );

  const checkComplianceRestored = useCallback(() => {
    if (!isOutRef.current) return;
    if (
      typeof document !== 'undefined' &&
      !document.hidden &&
      document.hasFocus() &&
      Boolean(document.fullscreenElement)
    ) {
      stopAlertLoops();
    }
  }, [stopAlertLoops]);

  useEffect(() => {
    if (!enabled || !attemptId) {
      stopAlertLoops();
      closeProctoringAudio(audioCtxRef);
      return;
    }

    if (
      typeof document !== 'undefined' &&
      !document.title.includes('RETURN TO EXAM') &&
      !document.title.includes('EXAM LOCKING SOON')
    ) {
      originalTitleRef.current = document.title || 'Quizora';
    }

    if (typeof document !== 'undefined' && document.fullscreenElement) {
      wasFullscreenRef.current = true;
      setIsFullscreen(true);
    }

    const handleUserGesture = () => {
      unlockProctoringAudio(audioCtxRef);
    };

    const handleVisibilityChange = () => {
      if (document.hidden || document.visibilityState === 'hidden') {
        enterOutOfCompliance('TAB_SWITCH');
      } else {
        checkComplianceRestored();
      }
    };

    const handleWindowBlur = () => {
      enterOutOfCompliance(document.hidden ? 'TAB_SWITCH' : 'WINDOW_BLUR');
    };

    const handleWindowFocus = () => {
      checkComplianceRestored();
    };

    const handleFullscreenChange = () => {
      if (document.fullscreenElement) {
        wasFullscreenRef.current = true;
        setIsFullscreen(true);
        checkComplianceRestored();
      } else {
        setIsFullscreen(false);
        if (wasFullscreenRef.current) {
          wasFullscreenRef.current = false;
          enterOutOfCompliance('FULLSCREEN_EXIT');
        }
      }
    };

    // If fullscreen fails to engage on start after short browser transition window, trigger overlay/check
    const startupTimer = window.setTimeout(() => {
      if (
        enabled &&
        attemptId &&
        !lockedDownRef.current &&
        typeof document !== 'undefined'
      ) {
        if (document.fullscreenElement) {
          wasFullscreenRef.current = true;
          setIsFullscreen(true);
        } else {
          setIsFullscreen(false);
          enterOutOfCompliance('FULLSCREEN_EXIT');
        }
      }
    }, 800);

    window.addEventListener('pointerdown', handleUserGesture, { passive: true });
    window.addEventListener('keydown', handleUserGesture, { passive: true });
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleWindowBlur);
    window.addEventListener('focus', handleWindowFocus);
    document.addEventListener('fullscreenchange', handleFullscreenChange);

    return () => {
      window.clearTimeout(startupTimer);
      window.removeEventListener('pointerdown', handleUserGesture);
      window.removeEventListener('keydown', handleUserGesture);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleWindowBlur);
      window.removeEventListener('focus', handleWindowFocus);
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      stopAlertLoops();
      closeProctoringAudio(audioCtxRef);
    };
  }, [
    attemptId,
    enabled,
    enterOutOfCompliance,
    checkComplianceRestored,
    stopAlertLoops,
  ]);

  const enterFullscreen = useCallback(async () => {
    unlockProctoringAudio(audioCtxRef);
    const active = await requestExamFullscreen();
    if (active) {
      wasFullscreenRef.current = true;
      setIsFullscreen(true);
      checkComplianceRestored();
    }
  }, [checkComplianceRestored]);

  const remainingCountdownSeconds = Math.max(
    0,
    PROGRESSIVE_COUNTDOWN_SECONDS - secondsElapsed,
  );
  const secondsUntilNextStrike =
    secondsElapsed < 5 ? Math.max(1, 5 - secondsElapsed) : Math.max(0, 10 - secondsElapsed);

  return {
    violationCount,
    threshold,
    remainingStrikes: Math.max(0, threshold - violationCount),
    isFlagged,
    isFullscreen,
    isOutOfCompliance,
    secondsElapsed,
    remainingCountdownSeconds,
    secondsUntilNextStrike,
    activeViolationReason,
    lastViolationType,
    warningBanner,
    dismissBanner: () => setWarningBanner(null),
    enterFullscreen,
  };
}
