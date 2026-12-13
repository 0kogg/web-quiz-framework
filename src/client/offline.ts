/**
 * Registers the site's service worker (`offline: true`), or removes one an
 * earlier build installed when the option is off. Needs a secure context
 * (HTTPS or localhost); elsewhere `navigator.serviceWorker` is absent and
 * this does nothing.
 */
export function syncServiceWorker(serviceWorker: string | false | undefined, scope: string): void {
  const container = (navigator as Navigator & { serviceWorker?: ServiceWorkerContainer })
    .serviceWorker;
  if (container === undefined || serviceWorker === undefined) {
    return;
  }
  const scopeUrl = scope === "" ? "/" : scope;
  if (serviceWorker === false) {
    void container
      .getRegistration(scopeUrl)
      .then((registration) => registration?.unregister())
      .catch(() => undefined);
    return;
  }
  void container.register(serviceWorker, { scope: scopeUrl }).catch(() => undefined);
}
