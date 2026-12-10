import { shareMessage } from "../../shared/messages.ts";
import { greetingPath } from "../../shared/greeting.ts";
import { siteUrl } from "./router.ts";

export { shareMessage };

/** A business's greeting link ends with the business's name (greetingPath). */
export function greetingUrl(id: string, business?: string): string {
  return siteUrl(greetingPath(id, business));
}

export function whatsappHref(url: string, message: (url: string) => string = shareMessage): string {
  return `https://wa.me/?text=${encodeURIComponent(message(url))}`;
}

export function canNativeShare(): boolean {
  return typeof navigator !== "undefined" && typeof navigator.share === "function";
}

/** Returns false when the user dismissed the sheet or sharing is unavailable. */
export async function nativeShare(url: string): Promise<boolean> {
  if (!canNativeShare()) return false;
  try {
    await navigator.share({ title: "A New Year greeting for you", text: shareMessage(url).replace(url, "").trim(), url });
    return true;
  } catch {
    return false;
  }
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

export function canShareFile(file: File): boolean {
  try {
    return typeof navigator.canShare === "function" && navigator.canShare({ files: [file] });
  } catch {
    return false;
  }
}

export async function shareFile(file: File): Promise<boolean> {
  try {
    await navigator.share({ files: [file], title: "New Year 2027 greeting" });
    return true;
  } catch {
    return false;
  }
}

/**
 * The video with its message, the way it lands in WhatsApp: the film, with the words
 * (and the site's link) as its caption. A web page can attach a file only through the
 * phone's share sheet, where the person picks WhatsApp.
 */
/** "blocked": the browser wants a fresh tap first (the one that asked has expired). */
export async function shareVideoWithText(file: File, text: string): Promise<"shared" | "cancelled" | "blocked" | "unsupported"> {
  // Some browsers answer canShare for files alone; the words still go, inside `text`
  // (never a separate `url`, which many targets drop when files come too).
  try {
    const ok = typeof navigator.canShare === "function" && (navigator.canShare({ files: [file], text }) || navigator.canShare({ files: [file] }));
    if (!ok) return "unsupported";
  } catch {
    return "unsupported";
  }
  try {
    await navigator.share({ files: [file], text });
    return "shared";
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") return "cancelled";
    if (err instanceof DOMException && err.name === "NotAllowedError") return "blocked";
    return "unsupported";
  }
}

/** WhatsApp with the words typed in (and nothing attached): where a computer's browser can go. */
export function whatsappTextHref(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export { videoFilename } from "../../shared/greeting.ts";

/** WhatsApp, Instagram, Facebook in-app browsers often block downloads. */
export function isInAppBrowser(): boolean {
  const ua = navigator.userAgent;
  return /FBAN|FBAV|Instagram|WhatsApp|Line\/|; wv\)/i.test(ua);
}
