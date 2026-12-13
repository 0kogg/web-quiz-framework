import type { GradeStatus } from "../../../engine";
import type { MessageKey } from "../../i18n";

/** Message key for each grade status label. */
export const GRADE_STATUS_KEYS: Record<GradeStatus, MessageKey> = {
  correct: "feedback.correct",
  partial: "feedback.partial",
  incorrect: "feedback.incorrect",
  unanswered: "feedback.unanswered",
  "needs-self-review": "feedback.needs-self-review",
};
