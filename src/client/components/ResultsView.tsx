import type { JSX } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import {
  sessionScore,
  summarizeIntegrity,
  type AttemptSummary,
  type GradeStatus,
  type SessionState,
} from "../../engine";
import type { CompiledQuiz } from "../../schema";
import { sharedResultUrl, type SharedResult } from "../share";
import { loadAttemptHistory, recordAttempt, updateMissedQuestions } from "../storage";
import { AttemptHistory } from "./results/AttemptHistory";
import { IntegrityLog } from "./results/IntegrityLog";
import { ResultsSummary } from "./results/ResultsSummary";
import { ReviewList } from "./results/ReviewList";
import { computeTagPerformance, TagPerformance } from "./results/TagPerformance";

export { CorrectAnswerSummary } from "./results/AnswerSummary";
export { GRADE_STATUS_KEYS } from "./results/status";

export interface ResultsViewProps {
  quiz: CompiledQuiz;
  session: SessionState;
  onRetry: () => void;
  /** Opens the flashcard study mode when provided. */
  onStudy?: () => void;
}

/**
 * Results screen, in order: summary, per-question review, performance by
 * tag, then attempt history. Records the attempt once on mount.
 */
export function ResultsView({ quiz, session, onRetry, onStudy }: ResultsViewProps): JSX.Element {
  const score = sessionScore(session, quiz);
  const summary = session.lastAttempt ?? {
    score: score.score,
    maxScore: score.maxScore,
    percentage: score.percentage,
    passed: score.passed,
  };
  const counts: Record<GradeStatus, number> = {
    correct: 0,
    partial: 0,
    incorrect: 0,
    unanswered: 0,
    "needs-self-review": 0,
  };
  for (const result of score.results) {
    counts[result.status] += 1;
  }
  const questionsById = new Map(quiz.questions.map((question) => [question.id, question]));
  const tagScores = computeTagPerformance(score.results, questionsById);

  const [history, setHistory] = useState<AttemptSummary[]>([]);
  const [shareState, setShareState] = useState<"idle" | "copied" | "failed">("idle");
  const recorded = useRef(false);

  useEffect(() => {
    if (recorded.current) {
      return;
    }
    recorded.current = true;
    updateMissedQuestions(quiz.slug, score.results);
    recordAttempt(quiz.slug, summary);
    setHistory(loadAttemptHistory(quiz.slug));
  }, [quiz.slug, score.results, summary]);

  const share = (): void => {
    const payload: SharedResult = {
      v: 1,
      quiz: quiz.slug,
      title: quiz.title,
      score: summary.score,
      maxScore: summary.maxScore,
      percentage: summary.percentage,
      passed: summary.passed,
      ...(summary.completedAt === undefined ? {} : { completedAt: summary.completedAt }),
      results: score.results.map((result) => ({
        id: result.questionId,
        status: result.status,
        points: result.points,
        max: result.maxPoints,
      })),
      ...(quiz.settings.integrity === undefined
        ? {}
        : {
            integrity: {
              leaves: session.integrity?.leaves ?? 0,
              copies: summarizeIntegrity(session.integrity).copy,
            },
          }),
    };
    const clipboard = (navigator as Navigator & { clipboard?: Clipboard }).clipboard;
    if (clipboard === undefined) {
      setShareState("failed");
      return;
    }
    void clipboard
      .writeText(sharedResultUrl(`${location.origin}${location.pathname}`, payload))
      .then(
        () => setShareState("copied"),
        () => setShareState("failed"),
      );
  };

  return (
    <main id="wqf-main" class="wqf-results">
      <ResultsSummary
        summary={summary}
        counts={counts}
        allowRetry={quiz.settings.allowRetry}
        onRetry={onRetry}
        onStudy={onStudy}
        shareState={shareState}
        onShare={share}
      />
      <ReviewList
        results={score.results}
        questionsById={questionsById}
        answers={session.answers}
        showCorrectAnswer={quiz.settings.showCorrectAnswer}
      />
      {quiz.settings.integrity !== undefined && (
        <IntegrityLog
          log={session.integrity}
          questionNumber={(questionId) => {
            const index = session.selectedQuestionIds.indexOf(questionId);
            return index === -1 ? undefined : index + 1;
          }}
        />
      )}
      {tagScores.length > 0 && <TagPerformance scores={tagScores} />}
      {history.length > 0 && <AttemptHistory quizSlug={quiz.slug} history={history} />}
    </main>
  );
}
