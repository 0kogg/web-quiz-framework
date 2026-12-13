import type { JSX } from "preact";
import type { GradeResult } from "../../../engine";
import type { CompiledQuestion } from "../../../schema";
import { useTranslate, type MessageKey } from "../../i18n";
import { useMediaQuery } from "../../hooks/useMediaQuery";
import { Icon } from "../Icon";
import { DialogHeader, Modal } from "../Modal";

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
  const narrow = useMediaQuery("(max-width: 1099.98px)");
  const titleId = "wqf-question-panel-title";
  const contents = (
    <>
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
    </>
  );
  if (narrow) {
    return open ? (
      <Modal
        id="wqf-question-panel"
        class="wqf-question-sheet"
        labelledBy={titleId}
        onClose={onClose}
      >
        <DialogHeader
          titleId={titleId}
          title={t("quiz.questions")}
          closeLabel={t("common.close")}
          onClose={onClose}
          closeIcon={<Icon name="close" />}
        />
        {contents}
      </Modal>
    ) : (
      <div id="wqf-question-panel" hidden />
    );
  }
  return (
    <aside id="wqf-question-panel" class="wqf-sidebar" aria-labelledby={titleId}>
      <h2 id={titleId} class="wqf-eyebrow">
        {t("quiz.questions")}
      </h2>
      {contents}
    </aside>
  );
}
