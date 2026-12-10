import { useEffect, useRef, useState } from "react";
import type { SceneData } from "../greeting/frame.ts";
import type { Film } from "../greeting/film.ts";
import { ExportCancelled, detectExport, exportGreetingVideo, type ExportMethod } from "../export/exportVideo.ts";
import { track } from "./analytics.ts";
import { canShareFile, copyText, downloadBlob, isInAppBrowser, shareFile, shareVideoWithText, whatsappTextHref } from "./share.ts";

export type VideoState =
  | { kind: "idle" }
  | { kind: "working"; progress: number }
  | { kind: "ready"; file: File; blob: Blob; withMusic: boolean }
  | { kind: "failed"; message: string }
  | { kind: "unsupported" };

export interface VideoShareOptions {
  /** The greeting's film data, as the page draws it. */
  data: SceneData;
  film: Film;
  /** The MP4's name (videoFilename). */
  filename: string;
  /** The words that go with the video. */
  caption: string;
  /** The words when no video can be made here: the caption with the greeting's link. */
  linkCaption: () => string;
  say: (message: string) => void;
  /** True while the film on the page plays: the video gives way to it (yields each frame) until then. */
  gentle?: () => boolean;
  /** Make the video quietly as soon as it can: the sender's own greeting, so one tap sends it. */
  auto?: boolean;
  /** Count exports and shares in the funnel (not for the team's own greetings). Default true. */
  count?: boolean;
}

/**
 * The MP4 and how it leaves the page: made on the phone (WebCodecs), sent through the
 * share sheet with its caption, saved, or (on a computer) downloaded with the steps for
 * WhatsApp. Shared by the greeting page and the business studio's last step.
 *
 * A video made ahead (`auto`) stays out of sight until it is asked for (`view`), so the
 * actions look as they always do until then; a tap while it is being made sends it the
 * moment it is ready, if the phone still counts that tap as fresh.
 */
export function useVideoShare(options: VideoShareOptions) {
  const opts = useRef(options);
  opts.current = options;
  const [video, setVideo] = useState<VideoState>({ kind: "idle" });
  const [method, setMethod] = useState<ExportMethod | null | "checking">("checking");
  const [revealed, setRevealed] = useState(false);
  const [stepsFile, setStepsFile] = useState<string | null>(null);
  const revealedRef = useRef(false);
  // The video is being made because "Send on WhatsApp" was tapped: say so, and send it when done.
  const forWhatsAppRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  const autoMadeRef = useRef(false);

  useEffect(() => {
    void detectExport().then(setMethod);
  }, []);

  useEffect(() => () => abortRef.current?.abort(), []);

  const count = (event: Parameters<typeof track>[0]) => {
    if (opts.current.count !== false) track(event);
  };

  const reveal = () => {
    revealedRef.current = true;
    setRevealed(true);
  };

  const say = (message: string) => opts.current.say(message);

  /** Hand off from the tap so the native share sheet has user activation. */
  const sendVideo = async (file: File, blob: Blob) => {
    count("share_whatsapp");
    const caption = opts.current.caption;
    // Copied first, inside the tap: WhatsApp on some phones (iPhone often) drops the words when a video is shared.
    const copying = copyText(caption);
    const result = await shareVideoWithText(file, caption);
    if (result === "blocked") {
      say("Your video is ready. Tap Send on WhatsApp.");
      return;
    }
    if (result === "shared") {
      if (await copying) say("If your phone strips the caption in WhatsApp, just paste — it's already copied.");
      return;
    }
    if (result === "cancelled") return;
    // No share sheet for files (a computer): save the attachment and show how to add the caption.
    downloadBlob(blob, file.name);
    const copied = await copying;
    setStepsFile(file.name);
    say(copied ? "Caption copied." : "Use Copy caption to get the wish.");
  };

  /** Make the MP4. `quiet`: made ahead for the sender, not asked for, so not counted as an export. */
  const start = async (quiet = false) => {
    if (method === null) {
      setVideo({ kind: "unsupported" });
      return;
    }
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setVideo({ kind: "working", progress: 0 });
    if (!quiet) count("export_started");
    const { data, film, filename, gentle } = opts.current;
    try {
      const { blob, withMusic } = await exportGreetingVideo(data, (p) => setVideo({ kind: "working", progress: p }), ctrl.signal, film, gentle);
      const file = new File([blob], filename, { type: "video/mp4" });
      setVideo({ kind: "ready", file, blob, withMusic });
      if (!quiet) count("export_completed");
      // Asked for while it was being made: open WhatsApp now. If the phone says the tap has
      // expired, the button turns into "Tap to Send on WhatsApp" for one more tap.
      if (forWhatsAppRef.current && revealedRef.current) void sendVideo(file, blob);
    } catch (err) {
      if (err instanceof ExportCancelled) {
        setVideo({ kind: "idle" });
        return;
      }
      if (!quiet) count("export_failed");
      setVideo({ kind: "failed", message: "This phone couldn't finish the video." });
    }
  };

  // The sender's video starts as the greeting opens, alongside the film (which it gives way to),
  // so it is usually ready before the Send button is tapped: one tap then opens WhatsApp.
  const startRef = useRef(start);
  startRef.current = start;
  useEffect(() => {
    if (!options.auto || autoMadeRef.current || video.kind !== "idle" || !method || method === "checking") return;
    if ((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return;
    const timer = setTimeout(() => {
      autoMadeRef.current = true;
      void startRef.current(true);
    }, 800);
    return () => clearTimeout(timer);
  }, [options.auto, video.kind, method]);

  const saveVideo = async (file: File, blob: Blob) => {
    if (canShareFile(file)) {
      count("share_video");
      const ok = await shareFile(file);
      if (ok) return;
    }
    count("download_video");
    downloadBlob(blob, file.name);
    say(isInAppBrowser() ? "If nothing downloads, open this page in Chrome or Safari." : "Downloading your video. Check your Downloads.");
  };

  /** "Send on WhatsApp": the video if it's ready; the link where no video can be made; else make it and send it. */
  const sendOnWhatsApp = () => {
    if (video.kind === "ready") {
      void sendVideo(video.file, video.blob);
      return;
    }
    if (method === null) {
      count("share_whatsapp");
      window.open(whatsappTextHref(opts.current.linkCaption()), "_blank", "noopener");
      return;
    }
    forWhatsAppRef.current = true;
    reveal();
    if (video.kind !== "working") void start(); // else the one being made shows its progress
  };

  const downloadVideo = () => {
    if (video.kind === "ready") {
      void saveVideo(video.file, video.blob);
      return;
    }
    forWhatsAppRef.current = false;
    reveal();
    if (video.kind !== "working") void start();
  };

  /** A tap on the Send button while the video is still being made: send it the moment it's ready. */
  const askEarly = () => {
    forWhatsAppRef.current = true;
    reveal();
    say("Almost ready. WhatsApp opens as soon as it's done.");
  };

  return {
    video,
    /** What the page shows: a video made ahead stays out of sight until it is asked for. */
    view: (revealed || video.kind === "unsupported" ? video : { kind: "idle" }) as VideoState,
    method,
    /** The video was asked for to send on WhatsApp (not to save). */
    forWhatsApp: forWhatsAppRef.current,
    stepsFile,
    closeSteps: () => setStepsFile(null),
    sendOnWhatsApp,
    sendVideo,
    saveVideo,
    downloadVideo,
    askEarly,
    cancel: () => abortRef.current?.abort(),
  };
}
