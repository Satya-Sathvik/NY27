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
import { href, navigate } from "../lib/router.ts";
import { isMine } from "../lib/mine.ts";
import { BUSINESS_PATH, businessDraftFrom } from "../lib/business.ts";
import { AUDIENCES } from "../../shared/business.ts";
import { copyText, videoFilename } from "../lib/share.ts";
import { greetingScene, greetingWords } from "../lib/greetingShare.ts";
import { useVideoShare } from "../lib/useVideoShare.ts";
import { midnightFilm } from "../midnight/film.ts";
import { CaptionHelp, ExportProgress, IconAction, PreparingButton, VideoProblem, WhatsAppSteps } from "../components/ShareParts.tsx";

type LoadState = { kind: "loading" } | { kind: "ready"; greeting: Greeting } | { kind: "missing"; message: string } | { kind: "error"; message: string };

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
  const [showActions, setShowActions] = useState(false);
  const [toast, setToast] = useState("");
  const [reported, setReported] = useState(false);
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
    const path = href(greetingPath(load.greeting.id, load.greeting.branding.businessName));
    if (window.location.pathname !== path) history.replaceState(history.state, "", path + window.location.search + window.location.hash);
  }, [load]);

  // Compose the score ahead of time so "Play with music" starts instantly.
  useEffect(() => {
    if (!kit) return;
    const data = load.kind === "ready" ? greetingScene(load.greeting) : undefined;
    const idle = setTimeout(() => void kit.film.renderMusic(data).catch(() => undefined), 1500);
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
    const data = load.kind === "ready" ? greetingScene(load.greeting) : undefined;
    if (!musicRef.current) musicRef.current = new MusicPlayer(() => kit.film.renderMusic(data));
    musicRef.current.unlock(); // inside the tap, before any await
    setMusic("loading");
    try {
      await kit.film.renderMusic(data);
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

  const onTime = useCallback((t: number) => {
    filmEndsAtRef.current = performance.now() + Math.max(0, FILM_SECONDS - t) * 1000;
    if (t >= SHOW_ACTIONS_AT) setShowActions(true);
  }, []);

  const sceneData = useMemo(() => (load.kind === "ready" ? greetingScene(load.greeting) : { recipientName: "", message: "", seed: 7 }), [load]);

  // The words that go out with it: the post message, and the caption the video carries.
  const ready = load.kind === "ready" ? load.greeting : null;
  const words = useMemo(() => (ready && kit ? greetingWords(ready, kit, mine) : null), [ready, kit, mine]);

  // The MP4: the sender's is made quietly from the moment the greeting opens, alongside the
  // film (which it gives way to), so one tap on "Send on WhatsApp" opens the share sheet with
  // it attached (the sheet needs that tap to be fresh).
  const share = useVideoShare({
    data: sceneData,
    film: kit?.film ?? midnightFilm,
    filename: ready ? videoFilename(ready.recipientName, kit?.id ?? "newyear", ready.branding?.businessName) : "greeting.mp4",
    caption: words?.caption ?? "",
    linkCaption: () => words?.linkCaption() ?? "",
    say,
    gentle: () => performance.now() < filmEndsAtRef.current,
    auto: Boolean(ready && kit && mine),
  });
  const { video, view, stepsFile } = share;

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
  // A business's greeting speaks for the business, and offers the studio to other businesses.
  const brand = greeting.branding;
  // Room for whichever panel is showing: the open message, else the role's actions.
  const panelHeight = stepsFile ? STEPS_HEIGHT : messageOpen ? (mine || captionOpen ? MESSAGE_HEIGHT.sender : MESSAGE_HEIGHT.recipient) : mine ? ACTIONS_HEIGHT.sender : ACTIONS_HEIGHT.recipient;
  const { postText, caption, linkFor } = words!;

  const copyPostMessage = async () => {
    track("share_post_message");
    say((await copyText(postText)) ? "Message copied. Paste it with the video." : "Couldn't copy the message.");
  };

  // Where the caption can't be copied, it opens in the message panel to select by hand.
  const copyCaption = async () => {
    if (await copyText(caption)) {
      say("Caption copied.");
    } else {
      share.closeSteps();
      setCaptionOpen(true);
      setMessageOpen(true);
    }
  };
  const captionControls = <CaptionHelp onCopy={() => void copyCaption()} />;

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
            <WhatsAppSteps filename={stepsFile} onCopy={() => void copyCaption()} onClose={share.closeSteps} />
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
            {view.kind === "working" && share.forWhatsApp ? (
              <div key="preparing" className="swap-in flex flex-col gap-1">
                <PreparingButton progress={view.progress} asked onTap={() => say("Almost ready. WhatsApp opens as soon as it's done.")} />
              </div>
            ) : view.kind === "working" ? (
              <div key="progress" className="swap-in">
                <ExportProgress
                  progress={view.progress}
                  label={share.forWhatsApp ? "Making your video for WhatsApp" : "Drawing your video"}
                  onCancel={share.cancel}
                />
              </div>
            ) : view.kind === "ready" ? (
              <div key="ready" className="swap-in flex flex-col gap-2">
                <Button variant="flame" onClick={() => void share.sendVideo(view.file, view.blob)}>
                  <MessageCircle className="size-5" strokeWidth={2} aria-hidden="true" />
                  {share.forWhatsApp ? "Tap to Send on WhatsApp" : "Send on WhatsApp"}
                </Button>
                <p className="text-center text-[0.9rem] leading-snug text-ink-dim text-pretty">
                  {view.withMusic ? "Video with music. " : "Video without music. "}
                  <button
                    type="button"
                    onClick={() => void share.saveVideo(view.file, view.blob)}
                    className="-my-2 inline-flex min-h-11 items-center font-medium text-ink underline underline-offset-4 hover:text-starlight"
                  >
                    Save video
                  </button>
                </p>
                {captionControls}
              </div>
            ) : mine && video.kind === "working" ? (
              <div key="preparing" className="flex flex-col gap-1">
                {/* Asked early: send the moment it's ready (the phone may want one more tap by then). */}
                <PreparingButton progress={video.progress} asked={false} onTap={share.askEarly} />
                {captionControls}
              </div>
            ) : mine ? (
              <div key="send" className="flex flex-col gap-1">
                <Button variant="flame" onClick={share.sendOnWhatsApp}>
                  <MessageCircle className="size-5" strokeWidth={2} aria-hidden="true" />
                  Send on WhatsApp
                </Button>
                {share.method && captionControls}
              </div>
            ) : (
              <Button key="send" variant="flame" onClick={greeting.senderName && !brand ? sendBack : () => makeOwn()} className="min-w-0">
                <span className="truncate">{greeting.senderName && !brand ? `Send one back to ${greeting.senderName}` : "Make one for someone"}</span>
              </Button>
            )}

            {view.kind === "failed" && <VideoProblem kind="failed" message={view.message} />}
            {view.kind === "unsupported" && <VideoProblem kind="unsupported" />}

            {view.kind !== "working" && <PostMessageCard text={postText} onCopy={copyPostMessage} onOpen={() => setMessageOpen(true)} />}

            <div className="grid auto-cols-fr grid-flow-col gap-1.5">
              {view.kind !== "ready" && view.kind !== "working" && (
                <IconAction label={view.kind === "failed" ? "Try download again" : "Download video"}
                  onClick={share.downloadVideo}
                >
                  <Download className="size-5" strokeWidth={1.8} aria-hidden="true" />
                </IconAction>
              )}
              {!mine && view.kind !== "working" ? (
                <IconAction label="WhatsApp" onClick={share.sendOnWhatsApp}>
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
