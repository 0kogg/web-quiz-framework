import type { JSX } from "preact";
import type { GradeStatus } from "../../../engine";
import { formatNumber } from "../../format";
import { useTranslate } from "../../i18n";
import { Icon } from "../Icon";
import { GRADE_STATUS_KEYS } from "./status";

export interface ScoreSummary {
  score: number;
  maxScore: number;
  percentage: number;
  passed: boolean;
}

export interface ResultsSummaryProps {
  summary: ScoreSummary;
  counts: Record<GradeStatus, number>;
  allowRetry: boolean;
  onRetry: () => void;
  onStudy?: () => void;
  shareState: "idle" | "copied" | "failed";
  onShare: () => void;
}

/** Score, pass state, non-zero status counts, and Retry / Flashcards / Share. */
export function ResultsSummary({
  summary,
  counts,
  allowRetry,
  onRetry,
  onStudy,
  shareState,
  onShare,
}: ResultsSummaryProps): JSX.Element {
  const t = useTranslate();
  const statuses = (Object.keys(GRADE_STATUS_KEYS) as GradeStatus[]).filter(
    (status) => counts[status] > 0,
  );
  return (
    <section class="wqf-card wqf-results__summary" aria-labelledby="wqf-results-title">
      {summary.passed && (
        <div class="wqf-results__emblem" aria-hidden="true">
          <Icon name="check" />
        </div>
      )}
      <h1 id="wqf-results-title" class="wqf-results__title" tabIndex={-1} data-wqf-heading>
        {t("results.title")}
      </h1>
      <p class="wqf-results__score">
        {formatNumber(summary.score)} / {formatNumber(summary.maxScore)}{" "}
        <span>({formatNumber(summary.percentage)}%)</span>
      </p>
      <p class={`wqf-badge ${summary.passed ? "wqf-badge--passed" : "wqf-badge--failed"}`}>
        {summary.passed ? t("results.passed") : t("results.notPassed")}
      </p>
      <ul class="wqf-results__breakdown">
        {statuses.map((status) => (
          <li key={status} class={`wqf-results__breakdown-item wqf-badge wqf-badge--${status}`}>
            {t(GRADE_STATUS_KEYS[status])}: <strong>{counts[status]}</strong>
          </li>
        ))}
      </ul>
      <div class="wqf-results__actions">
        {allowRetry && (
          <button type="button" class="wqf-button wqf-button--primary" onClick={onRetry}>
            {t("results.retry")}
          </button>
        )}
        {onStudy !== undefined && (
          <button type="button" class="wqf-button wqf-button--secondary" onClick={onStudy}>
            {t("flashcards.start")}
          </button>
        )}
        <button type="button" class="wqf-button wqf-button--secondary" onClick={onShare}>
          <span class="wqf-button-labels">
            <span
              class="wqf-button-labels__item"
              data-hidden={shareState !== "idle" ? "" : undefined}
              aria-hidden={shareState !== "idle"}
            >
              {t("results.share")}
            </span>
            <span
              class="wqf-button-labels__item"
              data-hidden={shareState !== "copied" ? "" : undefined}
              aria-hidden={shareState !== "copied"}
            >
              {t("results.shareCopied")}
            </span>
            <span
              class="wqf-button-labels__item"
              data-hidden={shareState !== "failed" ? "" : undefined}
              aria-hidden={shareState !== "failed"}
            >
              {t("results.shareFailed")}
            </span>
          </span>
        </button>
      </div>
    </section>
  );
}
