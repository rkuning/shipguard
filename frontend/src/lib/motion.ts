import { flushSync } from "react-dom";

export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return Boolean(window.matchMedia("(prefers-reduced-motion: reduce)")?.matches);
}

export function runViewTransition(update: () => void): void {
  if (typeof document === "undefined" || prefersReducedMotion()) {
    update();
    return;
  }

  if (typeof document.startViewTransition !== "function" || document.visibilityState === "hidden") {
    update();
    return;
  }

  try {
    const transition = document.startViewTransition(() => {
      flushSync(update);
    });
    // Rapid consecutive toggles intentionally abort the in-flight transition; ignore that expected rejection.
    transition.ready?.catch(() => {});
    transition.finished?.catch(() => {});
  } catch {
    update();
  }
}
