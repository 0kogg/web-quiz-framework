import { useEffect, useRef } from "preact/hooks";
import type { IntegrityEventKind } from "../../engine";
import type { IntegritySettings } from "../../schema";

export interface IntegrityMonitorOptions {
  /** `settings.integrity`; nothing is monitored when undefined. */
  settings: IntegritySettings | undefined;
  /** Monitor only while the learner is answering. */
  active: boolean;
  /** The element whose text copying is recorded (and blocked with `blockCopy`). */
  rootRef: { current: HTMLElement | null };
  onEvent: (kind: IntegrityEventKind) => void;
}

/** A tab switch fires both `blur` and `visibilitychange`: count them once. */
const LEAVE_DEDUPE_MS = 1000;

function isEditable(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || target.closest("input, textarea, select") !== null)
  );
}

/**
 * Integrity mode's browser side: reports leaving the page (hidden tab or
 * blurred window), leaving full screen, and copying question text. The rules
 * that decide what happens next live in the engine (`recordIntegrityEvent`).
 */
export function useIntegrityMonitor({
  settings,
  active,
  rootRef,
  onEvent,
}: IntegrityMonitorOptions): void {
  const handler = useRef(onEvent);
  handler.current = onEvent;
  const enabled = settings !== undefined && active;
  const blockCopy = settings?.blockCopy === true;
  const fullscreen = settings?.fullscreen === true;

  useEffect(() => {
    if (!enabled) {
      return;
    }
    let lastLeave = 0;
    let pendingBlur: number | undefined;
    const leave = (kind: IntegrityEventKind): void => {
      const now = Date.now();
      if (now - lastLeave < LEAVE_DEDUPE_MS) {
        return;
      }
      lastLeave = now;
      handler.current(kind);
    };
    const onVisibility = (): void => {
      if (document.visibilityState === "hidden") {
        leave("focus-loss");
      }
    };
    const onBlur = (): void => {
      // Focus moving into an embedded frame (a video in a question) blurs the
      // window without leaving the page.
      window.clearTimeout(pendingBlur);
      pendingBlur = window.setTimeout(() => {
        if (!(document.activeElement instanceof HTMLIFrameElement)) {
          leave("focus-loss");
        }
      }, 0);
    };
    const onFullscreen = (): void => {
      if (fullscreen && document.fullscreenElement === null) {
        leave("fullscreen-exit");
      }
    };
    const onCopy = (event: ClipboardEvent): void => {
      if (isEditable(event.target)) {
        return; // The learner's own answer.
      }
      if (blockCopy) {
        event.preventDefault();
      }
      handler.current("copy");
    };
    const root = rootRef.current;
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("blur", onBlur);
    document.addEventListener("fullscreenchange", onFullscreen);
    root?.addEventListener("copy", onCopy);
    return () => {
      window.clearTimeout(pendingBlur);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("fullscreenchange", onFullscreen);
      root?.removeEventListener("copy", onCopy);
    };
  }, [enabled, blockCopy, fullscreen, rootRef]);
}

/** Asks for full screen; browsers allow it only during a click or key press. */
export function requestFullscreen(): void {
  const element = document.documentElement;
  if (document.fullscreenElement === null && typeof element.requestFullscreen === "function") {
    element.requestFullscreen().catch(() => undefined);
  }
}
