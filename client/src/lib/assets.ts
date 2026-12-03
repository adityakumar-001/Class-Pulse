const API_BASE =
  (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, "") ?? "/api/v1";

/**
 * Avatar URLs are stored API-relative so the database does not depend on where
 * the app is deployed. When the API is configured on another origin, resolve
 * those paths against it so <img> tags load from the right host.
 */
export function resolveAssetUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  if (/^(?:https?:|data:|blob:)/i.test(url)) return url;

  if (url.startsWith("/api/") && /^https?:\/\//i.test(API_BASE)) {
    return new URL(url, new URL(API_BASE).origin).toString();
  }

  return url;
}
