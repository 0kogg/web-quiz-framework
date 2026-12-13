import type { JSX } from "preact";
import type { AttemptSummary } from "../../../engine";
import { downloadFile } from "../../download";
import { formatNumber } from "../../format";
import { useTranslate } from "../../i18n";
import { attemptHistoryToCsv, attemptHistoryToJson } from "../../storage";

export interface AttemptHistoryProps {
  quizSlug: string;
  history: AttemptSummary[];
}

/** Past attempts, newest first, with JSON and CSV export. */
export function AttemptHistory({ quizSlug, history }: AttemptHistoryProps): JSX.Element {
  const t = useTranslate();
  return (
    <section class="wqf-card wqf-history" aria-labelledby="wqf-history-title">
      <h2 id="wqf-history-title">{t("results.history")}</h2>
      <ol class="wqf-history__list">
        {[...history].reverse().map((attempt, index) => (
          <li key={`${attempt.completedAt ?? "attempt"}-${index}`} class="wqf-history__item">
            <span class="wqf-history__date">
              {attempt.completedAt === undefined
                ? t("results.attempt", { number: history.length - index })
                : new Date(attempt.completedAt).toLocaleString(
                    document.documentElement.lang || undefined,
                  )}
            </span>
            <span>
              {formatNumber(attempt.score)} / {formatNumber(attempt.maxScore)} (
              {formatNumber(attempt.percentage)}%)
            </span>
            <span class={`wqf-badge ${attempt.passed ? "wqf-badge--passed" : "wqf-badge--failed"}`}>
              {attempt.passed ? t("results.passed") : t("results.notPassed")}
            </span>
          </li>
        ))}
      </ol>
      <div class="wqf-history__actions">
        <button
          type="button"
          class="wqf-button wqf-button--secondary wqf-button--small"
          onClick={() =>
            downloadFile(
              attemptHistoryToJson(history),
              `${quizSlug}-history.json`,
              "application/json",
            )
          }
        >
          {t("results.exportJson")}
        </button>
        <button
          type="button"
          class="wqf-button wqf-button--secondary wqf-button--small"
          onClick={() =>
            downloadFile(attemptHistoryToCsv(history), `${quizSlug}-history.csv`, "text/csv")
          }
        >
          {t("results.exportCsv")}
        </button>
      </div>
    </section>
  );
}
