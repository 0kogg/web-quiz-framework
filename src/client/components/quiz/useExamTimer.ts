import { useEffect, useState } from "preact/hooks";
import { remainingSeconds, type SessionState } from "../../../engine";

export interface ExamTimerOptions {
  session: SessionState;
  /** `settings.timeLimitSeconds`; no timer when undefined. */
  timeLimit: number | undefined;
  /** The clock starts when answering begins, not while reading the intro. */
  running: boolean;
  setDeadline: (deadlineAt: number) => void;
}

/** Seconds left in a timed quiz (undefined when untimed), ticking every second. */
export function useExamTimer({
  session,
  timeLimit,
  running,
  setDeadline,
}: ExamTimerOptions): number | undefined {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!running || timeLimit === undefined || session.deadlineAt !== undefined) {
      return;
    }
    const start = Date.now();
    setNow(start);
    setDeadline(start + timeLimit * 1000);
  }, [running, timeLimit, session.deadlineAt, setDeadline]);

  useEffect(() => {
    if (session.deadlineAt === undefined) {
      return;
    }
    const interval = setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => {
      clearInterval(interval);
    };
  }, [session.deadlineAt]);

  const remaining = remainingSeconds(session, now);
  // Never show more than the limit (the deadline is set a moment after `now`
  // was last sampled).
  return remaining === undefined || timeLimit === undefined
    ? remaining
    : Math.min(remaining, timeLimit);
}

/** `m:ss` for the timer display. */
export function formatDuration(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}
