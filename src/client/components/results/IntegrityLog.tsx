import type { JSX } from "preact";
import { summarizeIntegrity, type IntegrityLog as Log } from "../../../engine";
import { formatDateTime } from "../../format";
import { useTranslate } from "../../i18n";

/** Results-screen record of integrity events (integrity mode only). */
export function IntegrityLog({
  log,
  questionNumber,
}: {
  log: Log | undefined;
  /** 1-based position of a question in this attempt, if it was presented. */
  questionNumber: (questionId: string) => number | undefined;
}): JSX.Element {
  const t = useTranslate();
  const counts = summarizeIntegrity(log);
  const events = log?.events ?? [];
  return (
    <section class="wqf-card wqf-integrity-log" aria-labelledby="wqf-integrity-log-title">
      <h2 id="wqf-integrity-log-title">{t("integrity.log")}</h2>
      <ul class="wqf-meta">
        <li>{t("integrity.leaves", { count: log?.leaves ?? 0 })}</li>
        <li>{t("integrity.fullscreenExits", { count: counts["fullscreen-exit"] })}</li>
        <li>{t("integrity.copies", { count: counts.copy })}</li>
      </ul>
      {events.length === 0 ? (
        <p class="wqf-muted">{t("integrity.none")}</p>
      ) : (
        <ol class="wqf-integrity-log__events">
          {events.map((event, index) => {
            const number =
              event.questionId === undefined ? undefined : questionNumber(event.questionId);
            return (
              <li key={index}>
                {t(`integrity.event.${event.kind}`)} · {formatDateTime(event.at)}
                {number === undefined ? "" : ` · ${t("quiz.question", { number })}`}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
