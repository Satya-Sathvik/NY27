import { useEffect, useState } from "react";

/**
 * Where the app is served from: "" at a site's root, "/NY27" on GitHub Pages (Vite's `base`,
 * set by scripts/pages-build.mjs). The app's own paths ("/", "/business", "/g/<id>") leave it out;
 * the address bar and links put it in.
 */
export const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

/** An app path as the address bar shows it. */
export function href(path: string): string {
  return BASE + path;
}

/** An app path as a full link, for sharing. */
export function siteUrl(path: string): string {
  return window.location.origin + BASE + path;
}

/** The app path of the page open now. */
export function currentPath(): string {
  const p = window.location.pathname;
  if (!BASE) return p;
  return p === BASE || p.startsWith(BASE + "/") ? p.slice(BASE.length) || "/" : p;
}

export function navigate(path: string, state?: unknown) {
  window.history.pushState(state ?? null, "", href(path));
  window.dispatchEvent(new PopStateEvent("popstate", { state: state ?? null }));
  window.scrollTo(0, 0);
}

export function usePath(): string {
  const [path, setPath] = useState(currentPath);
  useEffect(() => {
    const onPop = () => setPath(currentPath());
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  return path;
}
