import { pageview } from "@vercel/analytics";

export type AnalyticsAction =
  | "love-clicked"
  | "skip-clicked"
  | "export-clicked"
  | "import-clicked";

export function trackVirtualPageView(action: AnalyticsAction): void {
  if (typeof window === "undefined") return;
  const virtualPath = `/analytics/${action}`;
  pageview({ route: virtualPath, path: virtualPath });
}
