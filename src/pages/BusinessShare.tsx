import { useMemo, useRef, useState } from "react";
import { ChevronLeft, ClipboardCopy, Download, ExternalLink, MessageCircle, PencilLine, UserPlus } from "lucide-react";
import type { Greeting } from "../../shared/greeting.ts";
import { filmStyleLine, filmStyleOf } from "../../shared/filmStyles.ts";
import { FilmPreview } from "../components/FilmPreview.tsx";
import { PostMessageCard, PostMessageView } from "../components/PostMessage.tsx";
import { CaptionHelp, ExportProgress, IconAction, PreparingButton, VideoProblem, WhatsAppSteps } from "../components/ShareParts.tsx";
import { Button } from "../components/ui.tsx";
import { track } from "../lib/analytics.ts";
import { greetingScene, greetingWords } from "../lib/greetingShare.ts";
import { midnightKit } from "../lib/occasion.ts";
import { copyText, videoFilename } from "../lib/share.ts";
import { useVideoShare } from "../lib/useVideoShare.ts";
import { midnightFilm } from "../midnight/film.ts";

/** The film's length: the video made alongside the preview gives way to it for its first pass. */
const FILM_SECONDS = 14;

/**
 * The studio's last step: the greeting just made, its link, and every way to send it.
 * The same actions as the sender's own greeting page (/g/:id): the MP4 is made quietly
 * from the moment this step opens, so one tap on "Send on WhatsApp" opens the share sheet
 * with the video and its caption attached.
 */
export function ShareStep({
  greeting,
  team,
  stageRef,
  previewBox,
  onBack,
  onEdit,
  onAnother,
  onOpen,
}: {
  greeting: Greeting;
  team: boolean;
  /** The preview's row: the page's night is drawn around it. */
  stageRef: React.RefObject<HTMLDivElement | null>;
  /** The preview's width classes, the same as the style picker's. */
  previewBox: string;
  onBack: () => void;
  onEdit: () => void;
  onAnother: () => void;
  onOpen: () => void;
}) {
  const brand = greeting.branding;
  const businessName = brand?.businessName ?? "";
  const scene = useMemo(() => greetingScene(greeting), [greeting]);
  const words = useMemo(() => greetingWords(greeting, midnightKit, true), [greeting]);
  const [toast, setToast] = useState("");
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [messageOpen, setMessageOpen] = useState(false);
  const [captionOpen, setCaptionOpen] = useState(false);
  // The preview plays its first pass as this step opens; the video gives way to it until then.
  const filmEndsAt = useRef(performance.now() + FILM_SECONDS * 1000);
  const count = (event: Parameters<typeof track>[0]) => {
    if (!team) track(event);
  };

  const say = (message: string) => {
    setToast(message);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 2600);
  };

  const share = useVideoShare({
    data: scene,
    film: midnightFilm,
    filename: videoFilename(greeting.recipientName, "newyear", businessName || undefined),
    caption: words.caption,
    linkCaption: words.linkCaption,
    say,
    gentle: () => performance.now() < filmEndsAt.current,
    auto: true,
    count: !team,
  });
  const { video, view, stepsFile } = share;

  const copyLink = async () => {
    count("share_copy");
    say((await copyText(words.linkFor("copy"))) ? "Link copied" : "Couldn't copy the link. Select it to copy.");
  };

  const copyPostMessage = async () => {
    count("share_post_message");
    say((await copyText(words.postText)) ? "Message copied. Paste it with the video." : "Couldn't copy the message.");
  };

  // Where the caption can't be copied, it opens in the message panel to select by hand.
  const copyCaption = async () => {
    if (await copyText(words.caption)) {
      say("Caption copied.");
    } else {
      share.closeSteps();
      setCaptionOpen(true);
      setMessageOpen(true);
    }
  };
  const captionHelp = <CaptionHelp onCopy={() => void copyCaption()} />;

  // The link as people will see it: the address, without the https://.
  const shownUrl = words.url.replace(/^https?:\/\//, "");
  const styleId = filmStyleOf(greeting.look);

  return (
    <>
      <div ref={stageRef} className="mt-6 flex items-center justify-center">
        <div className={`relative aspect-[9/16] shrink-0 overflow-hidden rounded-[1rem] bg-night-950 [box-shadow:0_22px_44px_-20px_rgba(3,5,16,0.9)] ${previewBox}`}>
          <FilmPreview
            data={scene}
            label={`Your greeting for ${greeting.recipientName}: ${filmStyleLine(styleId, businessName)} Then the wish "${greeting.message}".`}
          />
          <span aria-hidden="true" className="star-ring pointer-events-none absolute inset-0 rounded-[1rem]" />
        </div>
      </div>

      {/* The link, and copying it. */}
      <div className="star-ring mt-6 flex items-center gap-2 rounded-2xl bg-night-900/45 py-1.5 pl-3.5 pr-1.5">
        <a
          href={words.url}
          onClick={(e) => {
            e.preventDefault();
            onOpen();
          }}
          className="min-w-0 flex-1 truncate py-1 text-[0.92rem] text-ink-dim underline-offset-4 hover:text-starlight hover:underline"
        >
          {shownUrl}
        </a>
        <button
          type="button"
          onClick={() => void copyLink()}
          className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[0.92rem] font-semibold text-starlight transition-colors hover:bg-night-700/70"
        >
          <ClipboardCopy className="size-4" strokeWidth={1.8} aria-hidden="true" />
          Copy link
        </button>
      </div>

      <section aria-label="Send your greeting" className="mt-5">
        {/* Each state takes the last one's place with the same eased rise. */}
        {stepsFile ? (
          <div key="steps" className="swap-in">
            <WhatsAppSteps filename={stepsFile} onCopy={() => void copyCaption()} onClose={share.closeSteps} />
          </div>
        ) : messageOpen ? (
          <div key="message" className="swap-in">
            <PostMessageView
              text={captionOpen ? words.caption : words.postText}
              onCopy={captionOpen ? async () => say((await copyText(words.caption)) ? "Caption copied." : "Select the caption to copy it.") : copyPostMessage}
              onClose={() => {
                setCaptionOpen(false);
                setMessageOpen(false);
              }}
            />
          </div>
        ) : (
          <div key="actions" className="swap-in flex flex-col gap-3">
            {view.kind === "working" && share.forWhatsApp ? (
              <PreparingButton progress={view.progress} asked onTap={() => say("Almost ready. WhatsApp opens as soon as it's done.")} />
            ) : view.kind === "working" ? (
              <ExportProgress progress={view.progress} label="Drawing your video" onCancel={share.cancel} />
            ) : view.kind === "ready" ? (
              <div className="flex flex-col gap-2">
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
                {captionHelp}
              </div>
            ) : video.kind === "working" ? (
              <div className="flex flex-col gap-1">
                {/* Asked early: send the moment it's ready (the phone may want one more tap by then). */}
                <PreparingButton progress={video.progress} asked={false} onTap={share.askEarly} />
                {captionHelp}
              </div>
            ) : (
              <div className="flex flex-col gap-1">
                <Button variant="flame" onClick={share.sendOnWhatsApp}>
                  <MessageCircle className="size-5" strokeWidth={2} aria-hidden="true" />
                  Send on WhatsApp
                </Button>
                {share.method && captionHelp}
              </div>
            )}

            {view.kind === "failed" && <VideoProblem kind="failed" message={view.message} linkWhere="above" />}
            {view.kind === "unsupported" && <VideoProblem kind="unsupported" />}

            {view.kind !== "working" && <PostMessageCard text={words.postText} onCopy={copyPostMessage} onOpen={() => setMessageOpen(true)} />}

            <div className="grid auto-cols-fr grid-flow-col gap-1.5">
              {view.kind !== "ready" && view.kind !== "working" && (
                <IconAction label={view.kind === "failed" ? "Try download again" : "Download video"} onClick={share.downloadVideo}>
                  <Download className="size-5" strokeWidth={1.8} aria-hidden="true" />
                </IconAction>
              )}
              <IconAction label="Open greeting" onClick={onOpen}>
                <ExternalLink className="size-5" strokeWidth={1.8} aria-hidden="true" />
              </IconAction>
              <IconAction label="Edit" onClick={onEdit}>
                <PencilLine className="size-5" strokeWidth={1.8} aria-hidden="true" />
              </IconAction>
            </div>

            <Button onClick={onAnother}>
              <UserPlus className="size-[1.1rem]" strokeWidth={1.8} aria-hidden="true" />
              Make one for someone else
            </Button>
          </div>
        )}
      </section>

      <div className="mt-6">
        <Button variant="quiet" onClick={onBack} className="-ml-3">
          <ChevronLeft className="size-4" strokeWidth={1.8} aria-hidden="true" />
          Back to the preview
        </Button>
      </div>

      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-[max(1rem,env(safe-area-inset-top))] z-20 flex justify-center">
        {toast && (
          <span className="rise-in rounded-full bg-starlight px-4 py-2 text-[0.92rem] font-medium text-night-900 shadow-[0_8px_24px_-6px_rgba(0,0,0,0.5)]">
            {toast}
          </span>
        )}
      </div>
    </>
  );
}
