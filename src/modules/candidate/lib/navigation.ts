import type { AppRouterInstance } from "next/dist/shared/lib/app-router-context.shared-runtime";

/**
 * Navigates back within the same origin when history exists; otherwise falls back to a safe route.
 */
export function navigateBackWithFallback(
  router: AppRouterInstance,
  fallback = "/dashboard/candidate/profile"
): void {
  if (typeof window !== "undefined" && window.history.length > 1) {
    const referrer = document.referrer;
    const isSameOrigin =
      !referrer || referrer.startsWith(window.location.origin);
    if (isSameOrigin) {
      router.back();
      return;
    }
  }
  router.push(fallback);
}
