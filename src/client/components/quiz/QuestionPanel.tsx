import type { JSX } from "preact";
import type { GradeResult } from "../../../engine";
import type { CompiledQuestion } from "../../../schema";
import { useTranslate, type MessageKey } from "../../i18n";
import { Icon } from "../Icon";

export interface QuestionPanelProps {
  questions: CompiledQuestion[];
  isAnswered: (questionId: string) => boolean;
  getResult: (questionId: string) => GradeResult | undefined;
  /** Index marked `aria-current="step"`, or undefined in the scroll layout. */
  currentIndex: number | undefined;
  open: boolean;
  answeredText: string;
  progressPercent: number;
  onNavigate: (index: number) => void;
  onClose: () => void;
}

/**
 * Question navigator with progress: a sticky sidebar at ≥ 1100px, a bottom
 * sheet (opened from the top bar) below that.
 */
export function QuestionPanel({
  questions,
  isAnswered,
  getResult,
  currentIndex,
  open,
  answeredText,
  progressPercent,
  onNavigate,
  onClose,
}: QuestionPanelProps): JSX.Element {
  const t = useTranslate();
  return (
    <>
      <aside
        id="wqf-question-panel"
        class={`wqf-sidebar${open ? " wqf-sidebar--open" : ""}`}
        aria-labelledby="wqf-question-panel-title"
        onKeyDown={(event) => {
          if (event.key === "Escape" && open) {
            event.preventDefault();
            onClose();
          }
        }}
      >
        <div class="wqf-sidebar__header">
          <h2 id="wqf-question-panel-title" class="wqf-eyebrow">
            {t("quiz.questions")}
          </h2>
          <button
            type="button"
            class="wqf-icon-button wqf-icon-button--quiet wqf-sidebar__close"
            aria-label={t("common.close")}
            title={t("common.close")}
            onClick={onClose}
          >
            <Icon name="close" />
          </button>
        </div>
        <nav class="wqf-navigator" aria-label={t("quiz.navigator")}>
          {questions.map((question, index) => {
            const result = getResult(question.id);
            const state = result?.status ?? (isAnswered(question.id) ? "answered" : "unanswered");
            return (
              <button
                key={question.id}
                type="button"
                class={`wqf-navigator__item wqf-navigator__item--${state}`}
                data-wqf-status={result?.status}
                aria-current={index === currentIndex ? "step" : undefined}
                onClick={() => onNavigate(index)}
              >
                {index + 1}
                <span class="wqf-visually-hidden"> {t(`quiz.state.${state}` as MessageKey)}</span>
              </button>
            );
          })}
        </nav>
        <div class="wqf-sidebar__progress">
          <div class="wqf-progress" aria-hidden="true">
            <div class="wqf-progress__bar" style={{ width: `${progressPercent}%` }} />
          </div>
          <p class="wqf-progress__label">{answeredText}</p>
        </div>
      </aside>
      {open && <div class="wqf-sidebar-backdrop" aria-hidden="true" onClick={onClose} />}
    </>
  );
}
