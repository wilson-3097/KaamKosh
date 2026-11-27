/**
 * The service worker updates itself in the background (vite.config.js: registerType "autoUpdate"),
 * but the open page keeps running the old code. This reloads the page once, when a new worker
 * takes control of a page that an older worker was already serving.
 * The first install also changes the controller (from none): that one is not an update, so it is
 * skipped. Returns a function that stops listening.
 */
export function reloadOnAppUpdate(
  workers = globalThis.navigator?.serviceWorker,
  reload = () => window.location.reload(),
) {
  if (!workers) return () => {};
  let served = Boolean(workers.controller);
  let reloading = false;
  const onChange = () => {
    if (!served) {
      served = true;
      return;
    }
    if (reloading) return;
    reloading = true;
    reload();
  };
  workers.addEventListener("controllerchange", onChange);
  return () => workers.removeEventListener("controllerchange", onChange);
}
