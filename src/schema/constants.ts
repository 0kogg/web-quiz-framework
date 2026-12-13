/**
 * Plain runtime values of the schema, with no Zod import.
 *
 * `src/engine/` and `src/client/` import runtime values from this file only:
 * anything that reaches `quiz.ts`, `questions.ts`, or `config.ts` pulls every
 * Zod schema into the browser bundle (see tests/client/bundle.test.ts).
 */

/** The only canonical schema version supported in v1. */
export const SCHEMA_VERSION = "1.0" as const;

/** Quiz ids and slugs are kebab-case. */
export const QUIZ_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const DIFFICULTIES = ["beginner", "intermediate", "advanced"] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

export const FEEDBACK_MODES = ["immediate", "deferred"] as const;
export type FeedbackMode = (typeof FEEDBACK_MODES)[number];

export const LAYOUTS = ["paginated", "scroll"] as const;
export type QuizLayout = (typeof LAYOUTS)[number];

/** What integrity mode does when the learner leaves the quiz page. */
export const INTEGRITY_FOCUS_ACTIONS = ["log", "warn", "submit"] as const;
export type IntegrityFocusAction = (typeof INTEGRITY_FOCUS_ACTIONS)[number];

/** The graded question types supported in v1. */
export const QUESTION_TYPES = [
  "single-choice",
  "multi-select",
  "true-false",
  "short-answer",
  "long-answer",
  "ordering",
  "matching",
  "terminal-output",
  "cloze",
] as const;
export type QuestionType = (typeof QUESTION_TYPES)[number];

/** Question ids are unique within a quiz. */
export const QUESTION_ID_PATTERN = /^[a-zA-Z0-9_-]+$/;

/** The URL slug for a quiz: explicit `slug` when present, otherwise `id`. */
export function resolveQuizSlug(quiz: { id: string; slug?: string | undefined }): string {
  return quiz.slug ?? quiz.id;
}
