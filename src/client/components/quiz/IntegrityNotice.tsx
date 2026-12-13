import type { JSX } from "preact";
import type { IntegritySettings } from "../../../schema";
import { useTranslate } from "../../i18n";

/** Intro-screen list of what integrity mode monitors, shown before starting. */
export function IntegrityNotice({ settings }: { settings: IntegritySettings }): JSX.Element {
  const t = useTranslate();
  return (
    <section class="wqf-integrity-notice" aria-labelledby="wqf-integrity-title">
      <h2 id="wqf-integrity-title" class="wqf-integrity-notice__title">
        {t("integrity.title")}
      </h2>
      <ul>
        <li>{t("integrity.rule.focus")}</li>
        {settings.focusLoss === "warn" && <li>{t("integrity.rule.warn")}</li>}
        {settings.focusLoss === "submit" && (
          <li>{t("integrity.rule.submit", { count: settings.maxFocusLoss })}</li>
        )}
        {settings.fullscreen && <li>{t("integrity.rule.fullscreen")}</li>}
        <li>{t(settings.blockCopy ? "integrity.rule.copyBlocked" : "integrity.rule.copy")}</li>
        <li>{t("integrity.rule.flashcards")}</li>
      </ul>
    </section>
  );
}
