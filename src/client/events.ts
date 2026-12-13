import type {
  AttemptSummary,
  GradeResult,
  IntegrityAction,
  IntegrityEvent,
  IntegrityLog,
  SessionState,
} from "../engine";
import type { CompiledQuiz, FeedbackMode } from "../schema";

/**
 * Version of the event `detail` payloads. Additive changes keep it; a field
 * removed or changed in meaning bumps it (docs/GUIDE.md, "Attempt events").
 */
export const QUIZ_EVENTS_VERSION = 1;

/** Attempt lifecycle events, dispatched on `document` as `wqf:<type>`. */
export type QuizEvent =
  | {
      type: "attempt-start";
      quiz: string;
      seed: string;
      questionIds: string[];
      feedbackMode: FeedbackMode;
    }
  | { type: "answer-checked"; quiz: string; result: GradeResult }
  | {
      type: "attempt-finish";
      quiz: string;
      summary: AttemptSummary;
      results: GradeResult[];
      integrity?: IntegrityLog;
    }
  | { type: "integrity"; quiz: string; event: IntegrityEvent; action: IntegrityAction };

export function attemptStartEvent(quiz: CompiledQuiz, session: SessionState): QuizEvent {
  return {
    type: "attempt-start",
    quiz: quiz.slug,
    seed: session.seed,
    questionIds: session.selectedQuestionIds,
    feedbackMode: session.feedbackMode,
  };
}

/** Dispatches `wqf:<type>` on `document` with `{ version, ...event }` as its detail. */
export function dispatchQuizEvent(event: QuizEvent): void {
  if (typeof document === "undefined" || typeof CustomEvent === "undefined") {
    return;
  }
  document.dispatchEvent(
    new CustomEvent(`wqf:${event.type}`, { detail: { version: QUIZ_EVENTS_VERSION, ...event } }),
  );
}
