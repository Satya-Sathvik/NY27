import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Building2, Download, Link2, MessageCircle, RotateCcw, PencilLine, Flag, Music2, VolumeX, UserPlus, SkipForward } from "lucide-react";
import { MusicPlayer } from "../audio/player.ts";
import { greetingPath, type Greeting } from "../../shared/greeting.ts";
import { filmStyleLine, filmStyleOf } from "../../shared/filmStyles.ts";
import { kitFor, kitNow, type OccasionKit } from "../lib/occasion.ts";
import { FADED_LOOK } from "../midnight/renderer.ts";
import { SceneCanvas } from "../components/SceneCanvas.tsx";
import { Button, MakerMark } from "../components/ui.tsx";
import { PostMessageCard, PostMessageView } from "../components/PostMessage.tsx";
// The sign-off on the canvas carries the Interioring lockup; the page adds no second mark.
import { ApiError, fetchGreeting, reportGreeting } from "../lib/api.ts";
import { recordVisit, track } from "../lib/analytics.ts";
import { trackedUrl } from "../../shared/links.ts";
import { navigate } from "../lib/router.ts";
import { isMine } from "../lib/mine.ts";
import { BUSINESS_PATH, businessDraftFrom } from "../lib/business.ts";
import { AUDIENCES } from "../../shared/business.ts";
import { businessPostMessage, businessRecipientPostMessage, greetingCaption } from "../../shared/messages.ts";
import {
  canShareFile,
  copyText,
  downloadBlob,
  greetingUrl,
  isInAppBrowser,
  shareFile,
  shareVideoWithText,
  videoFilename,
  whatsappTextHref,
} from "../lib/share.ts";
import { ExportCancelled, detectExport, exportGreetingVideo, type ExportMethod } from "../export/exportVideo.ts";

type LoadState = { kind: "loading" } | { kind: "ready"; greeting: Greeting } | { kind: "missing"; message: string } | { kind: "error"; message: string };

type VideoState =
  | { kind: "idle" }
  | { kind: "working"; progress: number }
  | { kind: "ready"; file: File; blob: Blob; withMusic: boolean }
  | { kind: "failed"; message: string }
  | { kind: "unsupported" };

// Room kept under the frame for the actions, sized to each role's tallest state
// (the sender's "video ready" stack), so buttons never sit on the sign-off.
// Both hold the message to post and end with the "Liked this?" link to the business studio.
const ACTIONS_HEIGHT = { sender: 366, recipient: 332 };
// The full post message takes the actions' place; the film eases up to make room.
const MESSAGE_HEIGHT = { sender: 312, recipient: 250 };
// On a computer, the steps for WhatsApp: attach the downloaded video, paste the copied message as its caption.
const STEPS_HEIGHT = 300;
const SHOW_ACTIONS_AT = 11.8;
// The Midnight film's length; the video made alongside it gives way until then.
const FILM_SECONDS = 14;
// "Skip to send" lands just before the sign-off, so the gift still settles into place.
const SKIP_TO = 11.4;
// While the film plays it gets the whole height; repeats keep a strip for "Skip to send".
const SKIP_ROOM = 76;

export function GreetingPage({ id }: { id: string }) {
  const navState = history.state as { greeting?: Greeting; fresh?: boolean; skippable?: boolean } | null;
  const [load, setLoad] = useState<LoadState>(() =>
    navState?.greeting?.id === id ? { kind: "ready", greeting: navState.greeting } : { kind: "loading" },
  );
  const mine = useMemo(() => Boolean(navState?.fresh) || isMine(id), [id, navState?.fresh]);
  const [playKey, setPlayKey] = useState(0);
  const [skipKey, setSkipKey] = useState(0);
  // Greetings made with "Make one for someone else" can skip to the send actions;
  // the first one always plays in full.
  const skippable = mine && Boolean(navState?.skippable);
  const [confirmReport, setConfirmReport] = useState(false);
  const [captionOpen, setCaptionOpen] = useState(false);
  const [messageOpen, setMessageOpen] = useState(false);
  const [stepsFile, setStepsFile] = useState<string | null>(null);
  const [showActions, setShowActions] = useState(false);
  const [toast, setToast] = useState("");
  const [video, setVideo] = useState<VideoState>({ kind: "idle" });
  const [exportMethod, setExportMethod] = useState<ExportMethod | null | "checking">("checking");
  const [reported, setReported] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  // The video is being made because "Send on WhatsApp" was tapped: say so, and say what's next.
  const forWhatsAppRef = useRef(false);
  // The sender's video is made quietly as the film ends, so one tap on "Send on WhatsApp"
  // opens the share sheet with it attached (the sheet needs that tap to be fresh). It shows
  // on the page only once asked for: until then the actions look as they always do.
  const [revealed, setRevealed] = useState(false);
  const revealedRef = useRef(false);
  const autoMadeRef = useRef(false);
  const startQuietRef = useRef<(() => void) | null>(null);
  // When the film on the page ends (performance.now()), so the video made alongside it gives way until then.
  const filmEndsAtRef = useRef(Number.POSITIVE_INFINITY);
  // The actions' real height, so the film always keeps clear of whatever the stack holds now.
  const [stackHeight, setStackHeight] = useState(0);
  const stackObserver = useRef<ResizeObserver | null>(null);
  const stackRef = useCallback((el: HTMLElement | null) => {
    stackObserver.current?.disconnect();
    stackObserver.current = null;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => setStackHeight(Math.ceil(el.getBoundingClientRect().height)));
    ro.observe(el);
    stackObserver.current = ro;
  }, []);
  const reveal = () => {
    revealedRef.current = true;
    setRevealed(true);
  };
  const musicRef = useRef<MusicPlayer | null>(null);
  const [music, setMusic] = useState<"off" | "loading" | "on">("off");
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  // The greeting's film and words. The site's own film is at hand; the room film's and
  // the old Diwali film's are fetched when such a greeting opens.
  const [kit, setKit] = useState<OccasionKit | null>(() => (navState?.greeting?.id === id ? kitNow(navState.greeting) : null));
  const occasion = load.kind === "ready" ? (load.greeting.occasion ?? "diwali") : null;
  useEffect(() => {
    if (load.kind !== "ready") return;
    let alive = true;
    void kitFor(load.greeting)
      .then((k) => alive && setKit(k))
      .catch(() => alive && setLoad({ kind: "error", message: "We couldn't open this greeting." }));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [occasion, id]);
  useEffect(() => kit?.enter?.(), [kit]);

  const fetchIt = useCallback(() => {
    setLoad({ kind: "loading" });
    fetchGreeting(id)
      .then((greeting) => setLoad({ kind: "ready", greeting }))
      .catch((err: unknown) => {
        if (err instanceof ApiError && err.status === 404)
          setLoad({ kind: "missing", message: "Greetings stay up for 45 days, or until someone reports them. Make a new one in under a minute." });
        else setLoad({ kind: "error", message: err instanceof Error ? err.message : "We couldn't open this greeting." });
      });
  }, [id]);

  useEffect(() => {
    if (load.kind === "loading") fetchIt();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    if (load.kind !== "ready") return;
    if (!mine) track("recipient_view", { once: true });
    recordVisit("greeting", mine ? "sender" : "recipient");
  }, [load.kind, mine]);

  useEffect(() => {
    if (load.kind !== "ready" || !kit) return;
    const business = load.greeting.branding?.businessName;
    document.title = business
      ? `A New Year greeting from ${business} · ${kit.site}`
      : `A ${kit.noun} greeting for ${load.greeting.recipientName} · ${kit.site}`;
  }, [load, kit]);

  // A business's greeting shows its name in the address too (/g/<id>/apex-studio), so a link
  // copied from the address bar reads as well as the one the buttons share.
  useEffect(() => {
    if (load.kind !== "ready" || !load.greeting.branding) return;
    const path = greetingPath(load.greeting.id, load.greeting.branding.businessName);
    if (window.location.pathname !== path) history.replaceState(history.state, "", path + window.location.search + window.location.hash);
  }, [load]);

  useEffect(() => {
    void detectExport().then(setExportMethod);
  }, []);

  useEffect(() => () => abortRef.current?.abort(), []);

  // Compose the score ahead of time so "Play with music" starts instantly.
  useEffect(() => {
    if (!kit) return;
    const idle = setTimeout(() => void kit.film.renderMusic().catch(() => undefined), 1500);
    return () => {
      clearTimeout(idle);
      musicRef.current?.close();
      musicRef.current = null;
    };
  }, [kit]);

  const skipToSend = () => {
    setSkipKey((k) => k + 1);
    if (music === "on") void musicRef.current?.play(SKIP_TO);
  };

  // Replaying (or turning the music on) keeps the actions in reach once they've appeared.
  const restart = (withMusic: boolean) => {
    setPlayKey((k) => k + 1);
    if (withMusic) void musicRef.current?.play(0);
  };

  const toggleMusic = async () => {
    if (music === "on") {
      musicRef.current?.stop();
      setMusic("off");
      return;
    }
    if (!kit) return;
    if (!musicRef.current) musicRef.current = new MusicPlayer(kit.film.renderMusic);
    musicRef.current.unlock(); // inside the tap, before any await
    setMusic("loading");
    try {
      await kit.film.renderMusic();
      setMusic("on");
      restart(true);
    } catch {
      setMusic("off");
    }
  };

  const say = (message: string) => {
    setToast(message);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 2600);
  };

  // The sender's video starts as the greeting opens, alongside the film (which it gives way to),
  // so it is usually ready before the Send button appears: one tap then opens WhatsApp.
  useEffect(() => {
    if (load.kind !== "ready" || !kit || !mine || autoMadeRef.current || video.kind !== "idle" || !exportMethod || exportMethod === "checking") return;
    if ((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return;
    const timer = setTimeout(() => {
      autoMadeRef.current = true;
      startQuietRef.current?.();
    }, 800);
    return () => clearTimeout(timer);
  }, [load.kind, kit, mine, video.kind, exportMethod]);

  const onTime = useCallback((t: number) => {
    filmEndsAtRef.current = performance.now() + Math.max(0, FILM_SECONDS - t) * 1000;
    if (t >= SHOW_ACTIONS_AT) setShowActions(true);
  }, []);

  const sceneData = useMemo(
    () =>
      load.kind === "ready"
        ? {
            recipientName: load.greeting.recipientName,
            senderName: load.greeting.senderName,
            message: load.greeting.message,
            seed: load.greeting.seed,
            look: load.greeting.look,
            ...(load.greeting.branding
              ? {
                  branding: {
                    businessName: load.greeting.branding.businessName,
                    businessEmail: load.greeting.branding.businessEmail,
                    logoUrl: load.greeting.branding.logoUrl,
                  },
                }
              : {}),
          }
        : { recipientName: "", message: "", seed: 7 },
    [load],
  );

  if (load.kind !== "ready") {
    return <Unavailable state={load} onRetry={fetchIt} />;
  }
  // The greeting is here but its film is still arriving (the room and Diwali films are separate downloads).
  if (!kit) {
    return (
      <div className="grid h-dvh place-items-center bg-night-950">
        <p role="status" className="text-[1.05rem] text-ink-dim">
          Opening your greeting…
        </p>
      </div>
    );
  }

  const greeting = load.greeting;
  // A business's link ends with its name: /g/<id>/apex-studio.
  const url = greetingUrl(greeting.id, greeting.branding?.businessName);
  // A business's greeting speaks for the business, and offers the studio to other businesses.
  const brand = greeting.branding;
  // Room for whichever panel is showing: the open message, else the role's actions.
  const panelHeight = stepsFile ? STEPS_HEIGHT : messageOpen ? (mine || captionOpen ? MESSAGE_HEIGHT.sender : MESSAGE_HEIGHT.recipient) : mine ? ACTIONS_HEIGHT.sender : ACTIONS_HEIGHT.recipient;
  // Each channel's link says where it was shared and by whom (the greeting's "With love" name).
  const linkFor = (source: "whatsapp" | "copy") => trackedUrl(url, source, greeting.senderName);

  /** Make the MP4. `quiet`: made ahead for the sender, not asked for, so not counted as an export. */
  const startExport = async (quiet = false) => {
    if (exportMethod === null) {
      setVideo({ kind: "unsupported" });
      return;
    }
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setVideo({ kind: "working", progress: 0 });
    if (!quiet) track("export_started");
    try {
      const { blob, withMusic } = await exportGreetingVideo(
        sceneData,
        (p) => setVideo({ kind: "working", progress: p }),
        ctrl.signal,
        kit.film,
        () => performance.now() < filmEndsAtRef.current,
      );
      const file = new File([blob], videoFilename(greeting.recipientName, kit.id, brand?.businessName), { type: "video/mp4" });
      setVideo({ kind: "ready", file, blob, withMusic });
      if (!quiet) track("export_completed");
      // Asked for while it was being made: open WhatsApp now. If the phone says the tap has
      // expired, the button turns into "Tap to Send on WhatsApp" for one more tap.
      if (forWhatsAppRef.current && revealedRef.current) void sendVideoOnWhatsApp(file, blob);
    } catch (err) {
      if (err instanceof ExportCancelled) {
        setVideo({ kind: "idle" });
        return;
      }
      if (!quiet) track("export_failed");
      setVideo({ kind: "failed", message: "This phone couldn't finish the video." });
    }
  };

  startQuietRef.current = () => void startExport(true);

  const saveVideo = async (file: File, blob: Blob) => {
    if (canShareFile(file)) {
      track("share_video");
      const ok = await shareFile(file);
      if (ok) return;
    }
    track("download_video");
    downloadBlob(blob, file.name);
    say(isInAppBrowser() ? "If nothing downloads, open this page in Chrome or Safari." : "Downloading your video. Check your Downloads.");
  };

  // The words to post with the video (a group, a chat or Status), crediting the sender.
  // The sender speaks to the recipient; a recipient posting it speaks for themselves.
  const site = trackedUrl(`${window.location.origin}${brand ? BUSINESS_PATH : kit.home}`, "post", greeting.senderName);
  const postText = brand
    ? mine
      ? businessPostMessage(brand.businessName, greeting.recipientName, site)
      : businessRecipientPostMessage(brand.businessName, site)
    : mine
      ? kit.postMessage(greeting.recipientName, site)
      : kit.recipientPostMessage(greeting.senderName, site);
  // The words that go with the video. The video is the greeting, so no "Open your greeting" link (the user's request, 8 Dec 2026).
  const captionParts = {
    recipientName: greeting.recipientName,
    message: greeting.message,
    sender: brand?.businessName || greeting.senderName,
    salutation: greeting.occasion === "diwali" ? "Happy Diwali" : "Happy New Year",
    familyLink: trackedUrl(`${window.location.origin}${kit.home}`, "whatsapp", greeting.senderName),
    businessLink: trackedUrl(`${window.location.origin}${BUSINESS_PATH}`, "whatsapp", greeting.senderName),
    forBusiness: Boolean(brand),
  };
  const caption = greetingCaption(captionParts);
  const copyPostMessage = async () => {
    track("share_post_message");
    say((await copyText(postText)) ? "Message copied. Paste it with the video." : "Couldn't copy the message.");
  };

  // Hand off from the tap so the native share sheet has user activation.
  const sendVideoOnWhatsApp = async (file: File, blob: Blob) => {
    track("share_whatsapp");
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
    // Save the attachment and show how to add the caption manually.
    downloadBlob(blob, file.name);
    const copied = await copying;
    setStepsFile(file.name);
    say(copied ? "Caption copied." : "Use Copy caption to get the wish.");
  };


  // What the drawer shows: a video made ahead stays out of sight until it is asked for.
  const captionControls = (
    <div className="-my-1 flex items-center justify-center gap-x-1.5 whitespace-nowrap text-[0.88rem] text-ink-dim">
      <span>No caption in WhatsApp?</span>
      <button type="button" className="min-h-10 text-starlight underline underline-offset-4" onClick={async () => {
        if (await copyText(caption)) {
          say("Caption copied.");
        } else {
          setCaptionOpen(true);
          setMessageOpen(true);
        }
      }}>Copy caption</button>
    </div>
  );

  const view: VideoState = revealed || video.kind === "unsupported" ? video : { kind: "idle" };

  const sendOnWhatsApp = () => {
    if (video.kind === "ready") {
      void sendVideoOnWhatsApp(video.file, video.blob);
      return;
    }
    // No way to make the video here: the link, as before.
    if (exportMethod === null) {
      track("share_whatsapp");
      // Without a video, the words carry the greeting's link.
      window.open(whatsappTextHref(greetingCaption({ ...captionParts, link: linkFor("whatsapp") })), "_blank", "noopener");
      return;
    }
    forWhatsAppRef.current = true;
    reveal();
    if (video.kind !== "working") void startExport(); // else the one being made shows its progress
  };

  const downloadVideo = () => {
    if (video.kind === "ready") {
      void saveVideo(video.file, video.blob);
      return;
    }
    forWhatsAppRef.current = false;
    reveal();
    if (video.kind !== "working") void startExport();
  };

  const copy = async () => {
    track("share_copy");
    say((await copyText(linkFor("copy"))) ? "Link copied" : "Couldn't copy the link. Use WhatsApp instead.");
  };

  const editThis = () => {
    if (brand) navigate(BUSINESS_PATH, { draft: businessDraftFrom(greeting, "edit") });
    else navigate(kit.home, { draft: kit.draft(greeting, "edit") });
  };

  // "Liked this?": the business studio, with the business's name carried over when this
  // greeting was made for one (our outreach), and the greeting it came from.
  const toStudio = () => {
    track("business_cta");
    const q = new URLSearchParams({ ref: greeting.id });
    const name = greeting.recipientName.trim();
    if (!mine && !brand && !(AUDIENCES as readonly string[]).includes(name)) q.set("business", name);
    navigate(`${BUSINESS_PATH}?${q}`);
  };

  const makeOwn = (draft?: object) => {
    track("recipient_create_start");
    navigate(kit.home, { fromRecipient: true, ...(draft ? { draft } : {}) });
  };

  // From Amma's greeting from Srini: one back to Srini, signed by Amma.
  const sendBack = () => {
    track("send_back");
    makeOwn(kit.draft(greeting, "back"));
  };

  // Same wish and signature, a new name and a new kolam: the quick way to send many.
  const makeAnother = () => {
    track("create_another");
    if (brand) navigate(BUSINESS_PATH, { another: true, draft: businessDraftFrom(greeting, "another") });
    else navigate(kit.home, { another: true, draft: kit.draft(greeting, "another") });
  };

  return (
    <div className={`relative h-dvh overflow-hidden ${kit.ground}`}>
      <h1 className="sr-only">
        A {kit.noun} greeting for {greeting.recipientName}
      </h1>
      <p aria-live="polite" className="sr-only">
        {showActions ? (mine ? "Your greeting is ready to send." : "The greeting has finished. You can make one of your own.") : ""}
      </p>
      <SceneCanvas
        mode="play"
        film={kit.film}
        data={sceneData}
        reserveBottom={showActions ? Math.max(panelHeight, stackHeight) : skippable ? SKIP_ROOM : 0}
        playKey={playKey}
        skipKey={skipKey}
        skipTo={SKIP_TO}
        onTime={onTime}
        label={
          !brand
            ? kit.describe(greeting)
            : filmStyleOf(greeting.look) === "mandala"
              ? `${kit.describe(greeting)} The ${brand.businessName} logo shines at the dial's centre.`
              : `A New Year greeting for ${greeting.recipientName}: ${filmStyleLine(filmStyleOf(greeting.look), brand.businessName)} Then the wish "${greeting.message}". Happy New Year 2027. May your lives and homes shine brighter. Warm New Year wishes from ${brand.businessName}.`
        }
      />

      <button
        type="button"
        onClick={toggleMusic}
        disabled={music === "loading"}
        className={`absolute left-[max(0.75rem,env(safe-area-inset-left))] top-[max(0.75rem,env(safe-area-inset-top))] z-10 inline-flex min-h-11 items-center gap-1.5 rounded-full px-3.5 text-[0.9rem] font-medium transition-colors ${
          music === "on" ? "text-ink-dim hover:text-starlight" : "star-ring bg-night-900/40 text-starlight hover:bg-night-700/70"
        }`}
      >
        {music === "on" ? (
          <VolumeX className="size-4" strokeWidth={1.8} aria-hidden="true" />
        ) : (
          <Music2 className="size-4" strokeWidth={1.8} aria-hidden="true" />
        )}
        {music === "on" ? "Music off" : music === "loading" ? "Tuning…" : "Play with music"}
      </button>

      <button
        type="button"
        onClick={() => restart(music === "on")}
        className="absolute right-[max(0.75rem,env(safe-area-inset-right))] top-[max(0.75rem,env(safe-area-inset-top))] z-10 inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-[0.9rem] text-ink-dim hover:text-starlight"
      >
        <RotateCcw className="size-4" strokeWidth={1.8} aria-hidden="true" />
        Replay
      </button>

      {skippable && !showActions && (
        <div className="absolute inset-x-0 bottom-0 z-10 flex justify-center px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <Button onClick={skipToSend}>
            <SkipForward className="size-[1.05rem]" strokeWidth={1.8} aria-hidden="true" />
            Skip to send
          </Button>
        </div>
      )}

      <section
        ref={stackRef}
        aria-label="Share this greeting"
        inert={!showActions}
        className={`absolute inset-x-0 bottom-0 z-10 flex flex-col px-5 pb-[max(0.9rem,env(safe-area-inset-bottom))] transition-[opacity,transform] duration-700 ease-[var(--ease-out-expo)] ${
          showActions ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-6 opacity-0"
        }`}
        style={{ minHeight: panelHeight }}
      >
        {/* Each state of the drawer takes the last one's place with the same eased rise. */}
        {stepsFile ? (
          <div key="steps" className="swap-in mx-auto w-full max-w-[28rem]">
            <WhatsAppSteps
              filename={stepsFile}
              onCopy={async () => {
                if (await copyText(caption)) {
                  say("Caption copied.");
                } else {
                  setStepsFile(null);
                  setCaptionOpen(true);
                  setMessageOpen(true);
                }
              }}
              onClose={() => setStepsFile(null)}
            />
          </div>
        ) : messageOpen ? (
          <div key="message" className="swap-in mx-auto w-full max-w-[28rem]">
            <PostMessageView
              text={captionOpen ? caption : postText}
              onCopy={captionOpen ? async () => say((await copyText(caption)) ? "Caption copied." : "Select the caption to copy it.") : copyPostMessage}
              onClose={() => {
                setCaptionOpen(false);
                setMessageOpen(false);
              }}
            />
          </div>
        ) : (
          <div key="actions" className="swap-in mx-auto flex w-full max-w-[28rem] flex-col gap-3">
            {view.kind === "working" && forWhatsAppRef.current ? (
              <div key="preparing" className="swap-in flex flex-col gap-1">
                <PreparingButton progress={view.progress} asked onTap={() => say("Almost ready. WhatsApp opens as soon as it's done.")} />
              </div>
            ) : view.kind === "working" ? (
              <div key="progress" className="swap-in">
                <ExportProgress
                  progress={view.progress}
                  label={forWhatsAppRef.current ? "Making your video for WhatsApp" : "Drawing your video"}
                  onCancel={() => abortRef.current?.abort()}
                />
              </div>
            ) : view.kind === "ready" ? (
              <div key="ready" className="swap-in flex flex-col gap-2">
                <Button variant="flame" onClick={() => void sendVideoOnWhatsApp(view.file, view.blob)}>
                  <MessageCircle className="size-5" strokeWidth={2} aria-hidden="true" />
                  {forWhatsAppRef.current ? "Tap to Send on WhatsApp" : "Send on WhatsApp"}
                </Button>
                <p className="text-center text-[0.9rem] leading-snug text-ink-dim text-pretty">
                  {view.withMusic ? "Video with music. " : "Video without music. "}
                  <button
                    type="button"
                    onClick={() => saveVideo(view.file, view.blob)}
                    className="-my-2 inline-flex min-h-11 items-center font-medium text-ink underline underline-offset-4 hover:text-starlight"
                  >
                    Save video
                  </button>
                </p>
                {captionControls}
              </div>
            ) : mine && video.kind === "working" ? (
              <div key="preparing" className="flex flex-col gap-1">
                <PreparingButton
                  progress={video.progress}
                  asked={false}
                  onTap={() => {
                    // Asked early: send the moment it's ready (the phone may want one more tap by then).
                    forWhatsAppRef.current = true;
                    reveal();
                    say("Almost ready. WhatsApp opens as soon as it's done.");
                  }}
                />
                {captionControls}
              </div>
            ) : mine ? (
              <div key="send" className="flex flex-col gap-1">
                <Button variant="flame" onClick={sendOnWhatsApp}>
                  <MessageCircle className="size-5" strokeWidth={2} aria-hidden="true" />
                  Send on WhatsApp
                </Button>
                {exportMethod && captionControls}
              </div>
            ) : (
              <Button key="send" variant="flame" onClick={greeting.senderName && !brand ? sendBack : () => makeOwn()} className="min-w-0">
                <span className="truncate">{greeting.senderName && !brand ? `Send one back to ${greeting.senderName}` : "Make one for someone"}</span>
              </Button>
            )}

            {(view.kind === "failed" || view.kind === "unsupported") && (
              <p role="alert" className="text-center text-[0.88rem] leading-snug text-alert text-pretty">
                {view.kind === "failed"
                  ? `${view.message} The link below works everywhere.`
                  : isInAppBrowser()
                    ? "Videos can't be made inside this app's browser. Open the link in Chrome or Safari, or share the link."
                    : "This browser can't make the video. Share the link instead: it plays the same greeting."}
              </p>
            )}

            {view.kind !== "working" && <PostMessageCard text={postText} onCopy={copyPostMessage} onOpen={() => setMessageOpen(true)} />}

            <div className="grid auto-cols-fr grid-flow-col gap-1.5">
              {view.kind !== "ready" && view.kind !== "working" && (
                <IconAction label={view.kind === "failed" ? "Try download again" : "Download video"}
                  onClick={downloadVideo}
                >
                  <Download className="size-5" strokeWidth={1.8} aria-hidden="true" />
                </IconAction>
              )}
              {!mine && view.kind !== "working" ? (
                <IconAction label="WhatsApp" onClick={sendOnWhatsApp}>
                  <MessageCircle className="size-5" strokeWidth={1.8} aria-hidden="true" />
                </IconAction>
              ) : null}
              <IconAction label="Copy link" onClick={copy}>
                <Link2 className="size-5" strokeWidth={1.8} aria-hidden="true" />
              </IconAction>
              {mine && view.kind !== "ready" && (
                <IconAction label="Edit" onClick={editThis}>
                  <PencilLine className="size-5" strokeWidth={1.8} aria-hidden="true" />
                </IconAction>
              )}
            </div>

            {mine && view.kind !== "working" && (
              <Button onClick={makeAnother}>
                <UserPlus className="size-[1.1rem]" strokeWidth={1.8} aria-hidden="true" />
                Make one for someone else
              </Button>
            )}

            {!mine && view.kind !== "working" && view.kind !== "ready" && (
              <div className="flex min-h-11 items-center justify-end gap-1 text-[0.8rem]">
                {greeting.senderName && !confirmReport && (
                  <button
                    type="button"
                    onClick={() => makeOwn()}
                    className="mr-auto inline-flex min-h-11 items-center gap-1 text-[0.9rem] font-medium text-ink-dim underline-offset-4 hover:text-starlight hover:underline"
                  >
                    <UserPlus className="size-3.5" strokeWidth={1.8} aria-hidden="true" />
                    Make one for someone else
                  </button>
                )}
                {confirmReport && !reported ? (
                  // Hiding is immediate and for everyone, so it takes a second, deliberate tap.
                  <>
                    <span className="mr-1 text-ink-dim">Hide this greeting for everyone?</span>
                    <button
                      type="button"
                      onClick={async () => {
                        setReported(true);
                        setConfirmReport(false);
                        try {
                          await reportGreeting(greeting.id);
                          say("Reported. This greeting is now hidden.");
                        } catch {
                          setReported(false);
                          say("Couldn't send the report. Try again.");
                        }
                      }}
                      className="inline-flex min-h-11 items-center rounded-full px-3 font-semibold text-alert hover:text-starlight"
                    >
                      Hide
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReport(false)}
                      className="inline-flex min-h-11 items-center rounded-full px-3 font-semibold text-ink hover:text-starlight"
                    >
                      Keep
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    disabled={reported}
                    onClick={() => setConfirmReport(true)}
                    className="inline-flex min-h-11 items-center gap-1 text-ink-faint hover:text-ink disabled:opacity-60"
                  >
                    <Flag className="size-3.5" strokeWidth={1.8} aria-hidden="true" />
                    {reported ? "Reported" : "Report"}
                  </button>
                )}
              </div>
            )}

            {view.kind !== "working" && (
              <button
                type="button"
                onClick={toStudio}
                className="mx-auto inline-flex min-h-11 items-center gap-1.5 rounded-full px-2 text-[0.9rem] text-ink-dim underline-offset-4 hover:text-starlight hover:underline"
              >
                <Building2 className="size-4 shrink-0" strokeWidth={1.8} aria-hidden="true" />
                {/* One line on every phone. */}
                <span className="hidden min-[480px]:inline">Liked this? Create your own branded wish for your business</span>
                <span className="min-[480px]:hidden">Liked this? Make one for your business</span>
              </button>
            )}
          </div>
        )}
      </section>

      <div aria-live="polite" className="pointer-events-none absolute inset-x-0 top-[calc(max(0.75rem,env(safe-area-inset-top))+3.5rem)] z-20 flex justify-center">
        {toast && (
          <span className="rise-in rounded-full bg-starlight px-4 py-2 text-[0.92rem] font-medium text-night-900 shadow-[0_8px_24px_-6px_rgba(0,0,0,0.5)]">
            {toast}
          </span>
        )}
      </div>
    </div>
  );
}

function IconAction({
  label,
  onClick,
  href,
  children,
}: {
  label: string;
  onClick?: () => void;
  href?: string;
  children: React.ReactNode;
}) {
  const cls =
    "flex min-h-16 flex-col items-center justify-center gap-1 rounded-2xl px-1 text-[0.76rem] font-medium leading-tight text-ink-dim transition-[transform,background-color,color] duration-300 ease-[var(--ease-spring)] hover:-translate-y-0.5 hover:bg-night-700/60 hover:text-starlight active:scale-95 active:duration-100";
  if (href)
    return (
      <a href={href} target="_blank" rel="noopener" onClick={onClick} className={cls}>
        {children}
        <span className="text-center">{label}</span>
      </a>
    );
  return (
    <button type="button" onClick={onClick} className={cls}>
      {children}
      <span className="text-center">{label}</span>
    </button>
  );
}

/** Export progress as a line of starlight dots lighting champagne, not a spinner. */
/**
 * On a computer: WhatsApp gives an attached video its own caption box, which a web page
 * can't fill. So: the video is in Downloads, the message is copied, and these are the steps.
 */
function WhatsAppSteps({ filename, onCopy, onClose }: { filename: string; onCopy: () => void; onClose: () => void }) {
  return (
    <div className="flex flex-col gap-3" role="region" aria-labelledby="wa-steps-title">
      <h2 id="wa-steps-title" className="font-display text-[1.35rem] font-bold leading-tight text-starlight">
        Send it in WhatsApp
      </h2>
      {isInAppBrowser() && (
        <p className="text-[0.9rem] leading-snug text-ink-dim">
          This app's browser may not save files. If the video isn't in your Downloads, open this page in Chrome or Safari.
        </p>
      )}
      <ol className="flex flex-col gap-2 text-[0.95rem] leading-snug text-ink">
        <li className="flex gap-3">
          <StepDot n={1} />
          <span>
            Open the chat and attach the video from your Downloads: <span className="font-semibold [overflow-wrap:anywhere]">{filename}</span>
          </span>
        </li>
        <li className="flex gap-3">
          <StepDot n={2} />
          <span>
            Click <span className="font-semibold">Add a caption</span> and press{" "}
            <kbd className="rounded bg-night-700 px-1.5 font-ui text-[0.85rem]">{/Mac|iPhone|iPad/.test(navigator.platform) ? "⌘" : "Ctrl"}</kbd>+
            <kbd className="rounded bg-night-700 px-1.5 font-ui text-[0.85rem]">V</kbd> or touch and hold to paste. Use Copy caption if you need to copy the wish first.
          </span>
        </li>
      </ol>
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="quiet" onClick={onClose}>
          Done
        </Button>
        <Button onClick={onCopy} className="whitespace-nowrap">
          Copy caption
        </Button>
        <a
          href="https://wa.me/"
          target="_blank"
          rel="noopener"
          className="ml-auto inline-flex min-h-12 items-center gap-1.5 whitespace-nowrap rounded-full bg-gold px-5 font-semibold text-night-950 transition-transform duration-300 ease-[var(--ease-spring)] hover:scale-[1.03] active:scale-[0.97]"
        >
          <MessageCircle className="size-5" strokeWidth={2} aria-hidden="true" />
          Open WhatsApp
        </a>
      </div>
    </div>
  );
}

function StepDot({ n }: { n: number }) {
  return (
    <span aria-hidden="true" className="star-ring inline-grid size-6 shrink-0 place-items-center rounded-full font-display text-[0.85rem] font-semibold text-ink-dim">
      {n}
    </span>
  );
}

/**
 * The Send button while the video is still being made: not gold yet (gold is for the one thing
 * to tap), with the video's progress along its foot. A phone only lets a page open WhatsApp
 * within a few seconds of a tap, so the button turns gold and asks for its tap once the video is ready.
 */
function PreparingButton({ progress, asked, onTap }: { progress: number; asked: boolean; onTap: () => void }) {
  const pct = Math.round(progress * 100);
  return (
    <Button
      variant="ring"
      aria-disabled="true"
      aria-live="polite"
      onClick={onTap}
      className="relative min-h-14 overflow-hidden text-[1.02rem]"
    >
      <MessageCircle className="size-5 opacity-70" strokeWidth={2} aria-hidden="true" />
      <span>
        {asked ? "Getting WhatsApp ready" : "Preparing your video"}… <span className="tabular-nums text-gold">{pct}%</span>
      </span>
      <span aria-hidden="true" className="absolute inset-x-6 bottom-2 h-[2px] rounded-full bg-starlight/15">
        <span
          className="block h-full rounded-full bg-gold [box-shadow:0_0_6px_color-mix(in_srgb,var(--color-gold)_70%,transparent)] transition-[width] duration-200"
          style={{ width: `${pct}%` }}
        />
      </span>
    </Button>
  );
}

function ExportProgress({ progress, label, onCancel }: { progress: number; label: string; onCancel: () => void }) {
  const pct = Math.round(progress * 100);
  return (
    <div className="flex flex-col gap-2" role="status" aria-live="polite">
      <div className="flex items-baseline justify-between text-[0.95rem]">
        <span className="font-semibold text-ink">{label}</span>
        <span className="tabular-nums text-gold">{pct}%</span>
      </div>
      <div className="relative h-3 w-full" aria-hidden="true">
        <div className="absolute inset-0 [background-image:radial-gradient(circle,color-mix(in_srgb,var(--color-starlight)_28%,transparent)_1.4px,transparent_1.9px)] [background-size:10px_12px]" />
        <div
          className="absolute inset-y-0 left-0 [background-image:radial-gradient(circle,var(--color-gold)_2px,transparent_2.6px)] [background-size:10px_12px] [filter:drop-shadow(0_0_3px_color-mix(in_srgb,var(--color-gold)_60%,transparent))] transition-[width] duration-200"
          style={{ width: `${pct}%` }}
        />
      </div>
      <div className="flex justify-between gap-3 text-[0.9rem] text-ink-faint">
        <span>Keep this screen open. It takes a few seconds.</span>
        <button type="button" onClick={onCancel} className="min-h-8 text-ink-dim underline underline-offset-4 hover:text-starlight">
          Cancel
        </button>
      </div>
    </div>
  );
}

const QUIET_SKY = { recipientName: "", message: "", seed: 2027, look: FADED_LOOK };

/** Loading, gone or broken: the quiet sky after the fireworks, and the way to make one. */
function Unavailable({ state, onRetry }: { state: LoadState; onRetry: () => void }) {
  return (
    <div className="relative min-h-dvh overflow-hidden bg-night-950">
      <SceneCanvas mode="stage" data={QUIET_SKY} label="A night sky after the fireworks, the last embers drifting down" />
      <main className="relative mx-auto flex min-h-dvh max-w-[28rem] flex-col justify-end gap-5 px-6 pb-[max(2rem,env(safe-area-inset-bottom))]">
        {state.kind === "loading" ? (
          <p role="status" className="font-display text-[2rem] font-semibold text-ink">
            Opening your greeting…
          </p>
        ) : (
          <>
            <h1 className="rise-in font-display text-[2.3rem] font-semibold leading-[1.02] tracking-[-0.015em] text-starlight text-balance">
              {state.kind === "missing" ? "The fireworks have faded" : "We couldn't open this greeting"}
            </h1>
            <p className="rise-in text-[1.02rem] leading-snug text-ink-dim text-pretty [animation-delay:100ms]">{"message" in state ? state.message : ""}</p>
            <div className="rise-in flex flex-col gap-2 [animation-delay:180ms]">
              {state.kind === "error" && (
                <Button variant="flame" onClick={onRetry}>
                  Try again
                </Button>
              )}
              <Button variant={state.kind === "error" ? "ring" : "flame"} onClick={() => navigate("/")}>
                Make a New Year greeting
              </Button>
            </div>
            <MakerMark />
          </>
        )}
      </main>
    </div>
  );
}
