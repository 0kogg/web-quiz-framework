import {
  checkQuestion,
  gradeSession,
  type GradeResult,
  type SessionScore,
  type SessionState,
} from "../engine";
import type { CompiledQuiz } from "../schema";

/**
 * Where answers are graded. The UI only grades through this interface, so the
 * same screens work with the in-browser engine (`createLocalGrader`) and, in
 * a protected build, with a grading server.
 *
 * @experimental Implementing your own grader is not yet covered by semver:
 * the interface may gain members (such as starting an attempt on a server)
 * before the protected mode ships (docs/PLAN.md, Phase 10). Using the default
 * local grader, or `createLocalGrader`, is stable.
 */
export interface QuizGrader {
  /** Grades one question of the attempt as it stands (immediate feedback). */
  check(session: SessionState, questionId: string): Promise<GradeResult>;
  /** Grades every presented question and returns the attempt score. */
  submit(session: SessionState): Promise<SessionScore>;
  /** True when grading runs in the browser with the answer key at hand. */
  readonly local: boolean;
}

/** Grades with the pure engine against the quiz's embedded answer key. */
export function createLocalGrader(quiz: CompiledQuiz): QuizGrader {
  return {
    local: true,
    check: (session, questionId) =>
      Promise.resolve(checkQuestion(session, quiz, questionId).result),
    submit: (session) => Promise.resolve(gradeSession(session, quiz)),
  };
}
