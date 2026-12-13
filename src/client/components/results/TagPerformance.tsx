import type { JSX } from "preact";
import type { GradeResult } from "../../../engine";
import type { CompiledQuestion } from "../../../schema";
import { formatNumber } from "../../format";
import { useTranslate } from "../../i18n";

export interface TagScore {
  tag: string;
  earned: number;
  max: number;
  percentage: number;
}

/** Earned/max points per question tag, weakest first. */
export function computeTagPerformance(
  results: GradeResult[],
  questionsById: Map<string, CompiledQuestion>,
): TagScore[] {
  const totals = new Map<string, { earned: number; max: number }>();
  for (const result of results) {
    for (const tag of questionsById.get(result.questionId)?.tags ?? []) {
      const entry = totals.get(tag) ?? { earned: 0, max: 0 };
      entry.earned += result.points;
      entry.max += result.maxPoints;
      totals.set(tag, entry);
    }
  }
  return [...totals.entries()]
    .map(([tag, { earned, max }]) => ({
      tag,
      earned,
      max,
      percentage: max > 0 ? Math.round((earned / max) * 100) : 0,
    }))
    .sort((a, b) => a.percentage - b.percentage || a.tag.localeCompare(b.tag));
}

export function TagPerformance({ scores }: { scores: TagScore[] }): JSX.Element {
  const t = useTranslate();
  return (
    <section class="wqf-card wqf-tag-performance" aria-labelledby="wqf-tag-title">
      <h2 id="wqf-tag-title">{t("results.byTag")}</h2>
      <ul class="wqf-tag-performance__list">
        {scores.map(({ tag, earned, max, percentage }) => (
          <li key={tag} class="wqf-tag-performance__row">
            <span class="wqf-tag">{tag}</span>
            <span class="wqf-tag-performance__track" aria-hidden="true">
              <span class="wqf-tag-performance__fill" style={{ width: `${percentage}%` }} />
            </span>
            <span class="wqf-tag-performance__value">
              {t("results.tagScore", {
                earned: formatNumber(earned),
                max: formatNumber(max),
                percentage,
              })}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
