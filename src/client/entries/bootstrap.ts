import type { UiMessagesConfig } from "../i18n";
import { syncServiceWorker } from "../offline";
import { setStorageNamespace } from "../storage";

/** Parses a `<script type="application/json">` block embedded by the generator. */
export function readEmbeddedJson<T>(id: string): T | undefined {
  const element = document.getElementById(id);
  if (element?.textContent === null || element?.textContent === undefined) {
    return undefined;
  }
  try {
    return JSON.parse(element.textContent) as T;
  } catch {
    return undefined;
  }
}

/** Page set-up shared by the catalog and quiz entries; returns the UI config. */
export function bootstrapPage(): UiMessagesConfig | undefined {
  const ui = readEmbeddedJson<UiMessagesConfig>("wqf-ui-data");
  const namespace = ui?.storageNamespace ?? "";
  setStorageNamespace(namespace);
  syncServiceWorker(ui?.serviceWorker, namespace);
  return ui;
}
