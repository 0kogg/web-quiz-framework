import type { IntegritySettings } from "../schema";
import type { SessionState } from "./session";

/** Things integrity mode records while a learner answers. */
export type IntegrityEventKind = "focus-loss" | "fullscreen-exit" | "copy";

export interface IntegrityEvent {
  kind: IntegrityEventKind;
  /** Epoch milliseconds, supplied by the caller to keep the engine deterministic. */
  at: number;
  /** The question shown when it happened, if any. */
  questionId?: string;
}

/** The integrity record of one attempt, stored in the session. */
export interface IntegrityLog {
  events: IntegrityEvent[];
  /** Times the learner left the quiz (page hidden or blurred, or full screen exited). */
  leaves: number;
}

/** What the UI should do after an event. */
export type IntegrityAction = "none" | "warn" | "submit";

export interface IntegrityOutcome {
  state: SessionState;
  action: IntegrityAction;
  /** Leaves left before the attempt is submitted (`focusLoss: "submit"` only). */
  leavesLeft?: number;
}

/** Most events kept per attempt, so a stuck listener can't fill storage. */
export const INTEGRITY_EVENT_LIMIT = 200;

const EVENT_KINDS = new Set<string>(["focus-loss", "fullscreen-exit", "copy"]);

/**
 * Records one integrity event and decides the response. Leaving the page and
 * leaving full screen count as leaves; copying is only recorded. Events after
 * the attempt is completed are ignored.
 */
export function recordIntegrityEvent(
  state: SessionState,
  event: IntegrityEvent,
  settings: IntegritySettings,
): IntegrityOutcome {
  if (state.status !== "in-progress") {
    return { state, action: "none" };
  }
  const log = state.integrity ?? { events: [], leaves: 0 };
  const isLeave = event.kind !== "copy";
  const leaves = log.leaves + (isLeave ? 1 : 0);
  const events = log.events.length < INTEGRITY_EVENT_LIMIT ? [...log.events, event] : log.events;
  const next: SessionState = { ...state, integrity: { events, leaves } };

  if (!isLeave || settings.focusLoss === "log") {
    return { state: next, action: "none" };
  }
  if (settings.focusLoss === "warn") {
    return { state: next, action: "warn" };
  }
  const leavesLeft = Math.max(settings.maxFocusLoss - leaves, 0);
  return { state: next, action: leavesLeft === 0 ? "submit" : "warn", leavesLeft };
}

/** Counts of each event kind, for the results screen and share links. */
export function summarizeIntegrity(
  log: IntegrityLog | undefined,
): Record<IntegrityEventKind, number> {
  const counts: Record<IntegrityEventKind, number> = {
    "focus-loss": 0,
    "fullscreen-exit": 0,
    copy: 0,
  };
  for (const event of log?.events ?? []) {
    counts[event.kind] += 1;
  }
  return counts;
}

/** Restores a stored log, dropping malformed events. */
export function parseIntegrityLog(value: unknown): IntegrityLog | undefined {
  if (typeof value !== "object" || value === null) {
    return undefined;
  }
  const record = value as Record<string, unknown>;
  const leaves = record["leaves"];
  const rawEvents = record["events"];
  if (typeof leaves !== "number" || !Number.isInteger(leaves) || leaves < 0) {
    return undefined;
  }
  if (!Array.isArray(rawEvents)) {
    return undefined;
  }
  const events: IntegrityEvent[] = [];
  for (const entry of rawEvents.slice(0, INTEGRITY_EVENT_LIMIT)) {
    if (typeof entry !== "object" || entry === null) {
      continue;
    }
    const event = entry as Record<string, unknown>;
    const kind = event["kind"];
    const at = event["at"];
    const questionId = event["questionId"];
    if (typeof kind === "string" && EVENT_KINDS.has(kind) && typeof at === "number") {
      events.push({
        kind: kind as IntegrityEventKind,
        at,
        ...(typeof questionId === "string" ? { questionId } : {}),
      });
    }
  }
  return { events, leaves };
}
