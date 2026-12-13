import type { JSX } from "preact";
import type { CompiledQuiz } from "../../../schema";
import { capitalize } from "../../format";
import { useTranslate } from "../../i18n";
import { RichContent } from "../RichContent";

export interface IntroStageProps {
  quiz: CompiledQuiz;
  questionCount: number;
  /** Saved progress: offer Resume plus Start over. */
  canResume: boolean;
  onStart: () => void;
  onStartOver: () => void;
  onStudy: () => void;
}

/** Title, metadata, rich intro, and Start/Resume, Start over, Flashcards. */
export function IntroStage({
  quiz,
  questionCount,
  canResume,
  onStart,
  onStartOver,
  onStudy,
}: IntroStageProps): JSX.Element {
  const t = useTranslate();
  return (
    <main id="wqf-main" class="wqf-card wqf-intro-screen">
      <h1 class="wqf-intro-screen__title" tabIndex={-1} data-wqf-heading>
        {quiz.title}
      </h1>
      {quiz.description !== "" && <p class="wqf-intro-screen__description">{quiz.description}</p>}
      <ul class="wqf-meta">
        <li>
          {t(questionCount === 1 ? "intro.questionCount.one" : "intro.questionCount.other", {
            count: questionCount,
          })}
        </li>
        {quiz.estimatedMinutes !== undefined && (
          <li>{t("intro.minutes", { minutes: quiz.estimatedMinutes })}</li>
        )}
        {quiz.difficulty !== undefined && <li>{capitalize(quiz.difficulty)}</li>}
        {quiz.category !== undefined && <li>{quiz.category}</li>}
      </ul>
      {quiz.intro !== undefined && (
        <RichContent html={quiz.intro} class="wqf-intro-screen__content" />
      )}
      <div class="wqf-intro-screen__actions">
        <button
          type="button"
          class="wqf-button wqf-button--primary wqf-button--large"
          onClick={onStart}
        >
          {canResume ? t("intro.resume") : t("intro.start")}
        </button>
        {canResume && (
          <button
            type="button"
            class="wqf-button wqf-button--secondary wqf-button--large"
            onClick={onStartOver}
          >
            {t("intro.startOver")}
          </button>
        )}
        <button
          type="button"
          class="wqf-button wqf-button--quiet wqf-button--large"
          onClick={onStudy}
        >
          {t("flashcards.start")}
        </button>
      </div>
    </main>
  );
}
