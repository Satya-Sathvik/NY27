import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronLeft, ChevronRight, Download, ImagePlus, Music2, PencilLine, RefreshCw, RotateCcw, Trash2, Upload, VolumeX } from "lucide-react";
import { LIMITS, WISH_STYLES, cleanText, greetingPath, type Greeting, type WishStyle } from "../../shared/greeting.ts";
import { AUDIENCES, BUSINESS_LIMITS, validateLeadInput, type LeadField } from "../../shared/business.ts";
import { BUSINESS_WISHES } from "../../shared/businessWishes.ts";
import { DEFAULT_FILM_STYLE, FILM_STYLES, filmStyleLine, filmStyleLook, isFilmStyleId } from "../../shared/filmStyles.ts";
import { MusicPlayer } from "../audio/player.ts";
import { FilmPreview } from "../components/FilmPreview.tsx";
import { SceneCanvas } from "../components/SceneCanvas.tsx";
import { Button, MakerMark, StepNumber } from "../components/ui.tsx";
import { randomSeed } from "../greeting/random.ts";
import { ApiError, createGreeting, createLead, fetchLeads, fetchLeadsCsv, uploadLogo, type Lead, type TeamLead } from "../lib/api.ts";
import { recordVisit, track } from "../lib/analytics.ts";
import {
  BUSINESS_DRAFT_KEY,
  TEAM_DRAFT_KEY,
  TEAM_KEY_KEY,
  blankBusinessDraft,
  loadLead,
  saveLead,
  type BusinessDraft,
} from "../lib/business.ts";
import { prefersReducedMotion } from "../lib/fonts.ts";
import { LOGO_ACCEPT, LogoError, prepareLogo } from "../lib/logoFile.ts";
import { rememberMine } from "../lib/mine.ts";
import { href, navigate } from "../lib/router.ts";
import { midnightFilm } from "../midnight/film.ts";
import { nightLook } from "../midnight/ambience.ts";
import { ShareStep } from "./BusinessShare.tsx";

const SHORT_STYLE: Record<WishStyle, string> = {
  warm: "Warm",
  cheerful: "Joyful",
  family: "Clients",
  playful: "Hopeful",
};

const field = "w-full bg-transparent text-[1.2rem] font-medium leading-tight text-starlight placeholder:text-ink-faint focus:outline-none";

/** The style picker's film box; the night behind the page is drawn round a box this size on every step. */
const PICK_BOX = "w-[min(13.5rem,calc(100vw-10.75rem))] sm:w-[15rem]";
/**
 * The film step's preview: as large as fits with the style's words and its gold button on one
 * screen (shorter screens get a smaller film); beside the words on a computer.
 */
const FILM_BOX =
  "w-[max(8rem,min(13.5rem,calc(100vw-10.75rem),calc((100dvh-29.5rem)*9/16)))] sm:w-[max(7rem,min(15rem,calc((100dvh-31rem)*9/16)))] lg:w-[max(9rem,min(15rem,calc((100dvh-11rem)*9/16)))]";
/** The preview step's film: as large as the phone allows with the heading above and the buttons below. */
const BIG_BOX = "w-[max(10rem,min(18rem,calc(100vw-3rem),calc((100dvh-25rem)*9/16)))]";
const FILM_FRAME = "relative aspect-[9/16] shrink-0 overflow-hidden bg-night-950 [box-shadow:0_22px_44px_-20px_rgba(3,5,16,0.9)]";

/**
 * The wizard's screens, in order. Step 2 (the details) has two: the business, then the greeting.
 * Each lives in its own history entry, so the phone's Back button steps back through them.
 */
type Screen = "film" | "business" | "greeting" | "preview" | "share";
const SCREENS: readonly Screen[] = ["film", "business", "greeting", "preview", "share"];
const STEPS: readonly { n: 1 | 2 | 3 | 4; label: string; screen: Screen }[] = [
  { n: 1, label: "Film", screen: "film" },
  { n: 2, label: "Details", screen: "business" },
  { n: 3, label: "Preview", screen: "preview" },
  { n: 4, label: "Share", screen: "share" },
];
const STEP_OF: Record<Screen, 1 | 2 | 3 | 4> = { film: 1, business: 2, greeting: 2, preview: 3, share: 4 };

/** Where the wizard is, in the history entry. The last step keeps its greeting, so Back from /g/:id returns to it. */
interface WizardEntry {
  screen: Screen;
  wi: number;
  greeting?: Greeting;
}

function readEntry(): WizardEntry | null {
  const s = history.state as Partial<WizardEntry> | null;
  return s && SCREENS.includes(s.screen as Screen) && typeof s.wi === "number" ? (s as WizardEntry) : null;
}

const LEAD_FIELD_ID: Record<LeadField, string> = { businessName: "lead-name", email: "lead-email", phone: "lead-phone" };

/** What a greeting is made from: going back and on again without changing anything doesn't make a second one. */
function draftKey(d: BusinessDraft): string {
  return JSON.stringify([cleanText(d.name, LIMITS.nameMax), d.message, d.style, d.sender, d.seed, d.filmStyle, d.displayName, d.email, d.showEmail, d.logoId ?? ""]);
}

function loadDraft(team: boolean, lead: Lead | null, fromLink: string): BusinessDraft {
  const fallback = blankBusinessDraft();
  let d: BusinessDraft | null = null;
  try {
    const fromNav = (history.state as { draft?: BusinessDraft } | null)?.draft;
    const raw = sessionStorage.getItem(team ? TEAM_DRAFT_KEY : BUSINESS_DRAFT_KEY);
    d = fromNav ?? (raw ? (JSON.parse(raw) as BusinessDraft) : null);
  } catch {
    d = null;
  }
  const draft = d && typeof d.message === "string" && WISH_STYLES.includes(d.style) ? { ...fallback, ...d } : fallback;
  if (!isFilmStyleId(draft.filmStyle)) draft.filmStyle = DEFAULT_FILM_STYLE;
  // The business's name carries over from the gate until it is changed here.
  if (!draft.displayName) draft.displayName = cleanText(lead?.businessName ?? fromLink, BUSINESS_LIMITS.displayNameMax);
  if (!draft.email && lead?.email) draft.email = lead.email;
  if (!draft.senderTouched) draft.sender = cleanText(draft.displayName, LIMITS.senderMax);
  return draft;
}

type GateErrors = Partial<Record<LeadField, string>>;

/**
 * The business studio (/business), and the team's version of it (/team): a wizard in four steps.
 *
 * 1. Film: the ten styles, each playing in the picker, with the page's night dressed for the one shown.
 * 2. Details, in two screens. The business: the lead gate (name, email and phone, kept for the tab's
 *    session so one business can make many greetings), the logo, and the name and email on the film.
 *    Then the greeting: who it's for, the wish, and who it's from.
 * 3. Preview: the greeting as it stands, large, with replay and music. "Save and share" saves the lead,
 *    uploads the logo and makes the greeting (the Worker checks the lead's token, so the gate can't be skipped).
 * 4. Share: the greeting just made, its link, and the same send actions as its own page.
 *
 * On /team, a team key (the TEAM_KEY secret) opens the page; the team makes greetings on a business's
 * behalf (email and phone optional) and lists and exports the leads.
 */
export default function Business({ team = false }: { team?: boolean }) {
  const params = useMemo(() => new URLSearchParams(window.location.search), []);
  const refId = params.get("ref") ?? "";
  const linkBusiness = cleanText(params.get("business") ?? "", BUSINESS_LIMITS.leadNameMax);

  const [teamKey, setTeamKey] = useState(() => {
    try {
      return team ? (sessionStorage.getItem(TEAM_KEY_KEY) ?? "") : "";
    } catch {
      return "";
    }
  });
  const [lead, setLead] = useState<Lead | null>(() => loadLead(team));
  const [draft, setDraft] = useState<BusinessDraft>(() => loadDraft(team, loadLead(team), linkBusiness));
  /** What "Save and share" is doing: saving the details, uploading the logo, making the greeting. */
  const [stage, setStage] = useState<"idle" | "lead" | "logo" | "greeting">("idle");

  // the gate
  const [gate, setGate] = useState(() => ({ businessName: lead?.businessName ?? linkBusiness, email: lead?.email ?? "", phone: lead?.phone ?? "" }));
  const [gateErrors, setGateErrors] = useState<GateErrors>({});

  // the logo
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  /** A logo picked before the business's details were saved: uploaded with the greeting. */
  const [pendingLogo, setPendingLogo] = useState<Blob | null>(null);
  const [logoBusy, setLogoBusy] = useState(false);
  const [logoError, setLogoError] = useState("");
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const [nameError, setNameError] = useState("");
  const [displayError, setDisplayError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [wishIndex, setWishIndex] = useState(() => Math.max(0, BUSINESS_WISHES[draft.style].indexOf(draft.message)));

  const stageRef = useRef<HTMLDivElement>(null);
  // The film step's words, beside the picker on a computer: the night's scene keeps out of them.
  const asideRef = useRef<HTMLDivElement>(null);
  const wishRef = useRef<HTMLTextAreaElement>(null);
  const repeatRef = useRef(Boolean((history.state as { another?: boolean } | null)?.another));

  const displayName = cleanText(draft.displayName, BUSINESS_LIMITS.displayNameMax);
  const recipient = cleanText(draft.name, LIMITS.nameMax);

  // ——— The wizard ———

  /** The greeting made at step 3, shown at step 4 (and kept in its history entry). */
  const [created, setCreated] = useState<Greeting | null>(() => readEntry()?.greeting ?? null);
  const createdKey = useRef<string | null>(null);
  // Back from the greeting page: the greeting shown is the one this draft made, unless the draft has moved on.
  if (createdKey.current === null && created && created.seed === draft.seed && created.recipientName === recipient) createdKey.current = draftKey(draft);

  const okBusiness = (lead !== null || validateLeadInput(gate, { team }).ok) && Boolean(displayName);
  const okGreeting = Boolean(recipient);
  /** The screen asked for, or the first one before it that still needs filling in. */
  const settle = (want: Screen, made: Greeting | null): Screen => {
    if (want === "share") return made ? "share" : settle("preview", made);
    if (want === "preview" && !(okBusiness && okGreeting)) return okBusiness ? "greeting" : "business";
    if (want === "greeting" && !okBusiness) return "business";
    return want;
  };
  const [screen, setScreen] = useState<Screen>(() => {
    const entry = readEntry();
    const nav = history.state as { draft?: unknown; another?: boolean } | null;
    // Edit from a greeting goes to the details; "Make one for someone else" straight to who it's for.
    const want: Screen = entry ? entry.screen : nav?.draft ? (nav.another ? "greeting" : "business") : "film";
    return settle(want, created);
  });
  const step = STEP_OF[screen];

  const posRef = useRef(readEntry()?.wi ?? 0);
  const trailRef = useRef<Record<number, Screen>>({});
  const pendingFocus = useRef<string | null>(repeatRef.current && screen === "greeting" ? "recipient" : null);
  const [focusTick, setFocusTick] = useState(0);
  const entryFor = (s: Screen, wi: number, made: Greeting | null) => ({ screen: s, wi, ...(s === "share" && made ? { greeting: made } : {}) });
  const here = () => window.location.pathname + window.location.search;

  // This entry now says where the wizard is (and lets go of the draft it brought, which is in the session now).
  useEffect(() => {
    trailRef.current[posRef.current] = screen;
    history.replaceState(entryFor(screen, posRef.current, created), "", here());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const show = (next: Screen, focus?: string) => {
    pendingFocus.current = focus ?? "screen-title";
    setScreen(next);
    setSaveError("");
    setFocusTick((t) => t + 1);
  };

  /** On to a screen (or back to one through the step list): a new history entry. */
  const go = (next: Screen, focus?: string, made: Greeting | null = created) => {
    const wi = posRef.current + 1;
    posRef.current = wi;
    trailRef.current[wi] = next;
    history.pushState(entryFor(next, wi, made), "", here());
    show(next, focus);
  };

  /** Back one screen: through history when that's where we came from, so the phone's Back agrees. */
  const back = () => {
    const prev = SCREENS[SCREENS.indexOf(screen) - 1];
    if (!prev) return;
    if (trailRef.current[posRef.current - 1] === prev) {
      history.back();
      return;
    }
    trailRef.current[posRef.current] = prev;
    history.replaceState(entryFor(prev, posRef.current, created), "", here());
    show(prev);
  };

  const onPopRef = useRef<() => void>(() => undefined);
  onPopRef.current = () => {
    const entry = readEntry();
    if (!entry) return; // leaving for another page
    posRef.current = entry.wi;
    const made = entry.greeting ?? created;
    if (entry.greeting) setCreated(entry.greeting);
    const next = settle(entry.screen, made);
    trailRef.current[entry.wi] = next;
    if (next !== entry.screen) history.replaceState(entryFor(next, entry.wi, made), "", here());
    show(next);
  };
  useEffect(() => {
    const onPop = () => onPopRef.current();
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  // A new screen: its heading takes focus (or the field to fix), from the top of the page.
  useLayoutEffect(() => {
    const id = pendingFocus.current;
    pendingFocus.current = null;
    if (!id) return;
    const el = document.getElementById(id);
    if (!el) return;
    if (id === "screen-title") window.scrollTo(0, 0);
    else el.scrollIntoView({ block: "center" });
    el.focus({ preventScroll: true });
  }, [focusTick]);

  // The night behind the page follows each screen's film box. It dips while it moves, so it
  // doesn't jump, and measures again once the screen has risen into place.
  const [stageKey, setStageKey] = useState(0);
  const [skyDip, setSkyDip] = useState(false);
  const firstScreen = useRef(true);
  useLayoutEffect(() => {
    const settleSoon = setTimeout(() => setStageKey((k) => k + 1), firstScreen.current ? 1000 : 650);
    if (firstScreen.current || prefersReducedMotion()) {
      firstScreen.current = false;
      setStageKey((k) => k + 1);
      return () => clearTimeout(settleSoon);
    }
    setSkyDip(true);
    const lift = setTimeout(() => {
      setStageKey((k) => k + 1);
      setSkyDip(false);
    }, 200);
    return () => {
      clearTimeout(lift);
      clearTimeout(settleSoon);
    };
  }, [screen]);

  useEffect(() => {
    if (team) return;
    track("business_view", { once: true });
    recordVisit("business");
  }, [team]);

  useEffect(() => {
    document.title = team ? "Team · Business greetings · New Year 2027" : "Your New Year film, with your logo · Interioring";
  }, [team]);

  useEffect(() => {
    try {
      sessionStorage.setItem(team ? TEAM_DRAFT_KEY : BUSINESS_DRAFT_KEY, JSON.stringify(draft));
    } catch {
      // storage unavailable
    }
  }, [draft, team]);

  useLayoutEffect(() => {
    const fit = () => {
      const el = wishRef.current;
      if (!el) return;
      el.style.height = "auto";
      el.style.height = `${el.scrollHeight}px`;
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [draft.message, screen]);

  // a picked logo's preview URL is ours to let go of
  useEffect(() => () => {
    if (logoPreview) URL.revokeObjectURL(logoPreview);
  }, [logoPreview]);

  const logoUrl = logoPreview ?? draft.logoUrl;
  const sceneData = useMemo(
    () => ({
      recipientName: recipient,
      message: draft.message,
      senderName: draft.sender,
      seed: draft.seed,
      look: filmStyleLook(draft.filmStyle),
      ...(displayName ? { branding: { businessName: displayName, businessEmail: draft.showEmail ? draft.email : undefined, ...(logoUrl ? { logoUrl } : {}) } } : {}),
    }),
    [recipient, draft.message, draft.seed, draft.sender, draft.showEmail, draft.email, draft.filmStyle, displayName, logoUrl],
  );
  // The style picker's film: the greeting as it stands, with stand-ins until a name and a business are typed.
  const previewData = useMemo(
    () => ({
      ...sceneData,
      recipientName: sceneData.recipientName || AUDIENCES[0],
      branding: { businessName: displayName || "Your business", ...(sceneData.branding?.businessEmail ? { businessEmail: sceneData.branding.businessEmail } : {}), ...(logoUrl ? { logoUrl } : {}) },
    }),
    [sceneData, displayName, logoUrl],
  );

  // The page behind the wizard takes on the world of the chosen style (midnight/ambience.ts).
  const skyData = useMemo(() => ({ recipientName: "", message: "", seed: draft.seed, look: nightLook(draft.filmStyle) }), [draft.seed, draft.filmStyle]);

  const update = (patch: Partial<BusinessDraft>) => setDraft((d) => ({ ...d, ...patch }));

  // ——— Step 1: the film style ———
  const styleIndex = Math.max(0, FILM_STYLES.findIndex((s) => s.id === draft.filmStyle));
  const filmStyle = FILM_STYLES[styleIndex];
  const stepStyle = (by: number) => update({ filmStyle: FILM_STYLES[(styleIndex + by + FILM_STYLES.length) % FILM_STYLES.length].id });

  // ——— Step 2: the business ———

  /** The gate's name and email flow into "On the greeting" until those are changed there. */
  const setGateField = (key: LeadField, value: string) => {
    const before = gate[key];
    setGate((g) => ({ ...g, [key]: value }));
    setGateErrors((e) => ({ ...e, [key]: undefined }));
    if (key === "businessName") {
      setDisplayError("");
      setDraft((d) => {
        if (d.displayName && d.displayName !== cleanText(before, BUSINESS_LIMITS.displayNameMax)) return d;
        const displayName = cleanText(value, BUSINESS_LIMITS.displayNameMax);
        return { ...d, displayName, ...(d.senderTouched ? {} : { sender: cleanText(displayName, LIMITS.senderMax) }) };
      });
    }
    if (key === "email") setDraft((d) => (d.email && d.email !== before.trim() ? d : { ...d, email: value.trim() }));
  };

  type Problem = { screen: Screen; focus: string };

  /** Step 2's first screen: the business's details and the name on the film. Shows the first error. */
  const checkBusiness = (): Problem | null => {
    if (!lead) {
      const check = validateLeadInput(gate, { team });
      if (!check.ok) {
        setGateErrors({ [check.field]: check.error });
        return { screen: "business", focus: LEAD_FIELD_ID[check.field] };
      }
    }
    if (!displayName) {
      setDisplayError("Add the name to show on the greeting.");
      return { screen: "business", focus: "display-name" };
    }
    return null;
  };

  /** Step 2's second screen: who it's for. */
  const checkGreeting = (): Problem | null => {
    if (!recipient) {
      setNameError("Add who it's for, or pick one of the groups below.");
      return { screen: "greeting", focus: "recipient" };
    }
    return null;
  };

  const focusField = (id: string) => {
    const el = document.getElementById(id);
    el?.scrollIntoView({ block: "center", behavior: prefersReducedMotion() ? "auto" : "smooth" });
    el?.focus({ preventScroll: true });
  };

  /** On to the next screen, unless something before it needs fixing: then that field, with its error. */
  const advance = (next: Screen) => {
    const problem = next === "greeting" ? checkBusiness() : next === "preview" ? (checkBusiness() ?? checkGreeting()) : null;
    if (!problem) go(next);
    else if (problem.screen === screen) focusField(problem.focus);
    else go(problem.screen, problem.focus);
  };

  /** The lead for this session: the one already saved, or a new one from step 2; else the field to fix. */
  const ensureLead = async (): Promise<Lead | { field: LeadField }> => {
    if (lead) return lead;
    const result = validateLeadInput({ ...gate, ...(refId ? { sourceGreetingId: refId } : {}) }, { team });
    if (!result.ok) {
      setGateErrors({ [result.field]: result.error });
      return { field: result.field };
    }
    setGateErrors({});
    setStage("lead");
    try {
      const saved = await createLead(result.value, team ? teamKey : undefined);
      saveLead(team, saved);
      setLead(saved);
      if (!team) track("business_lead");
      return saved;
    } catch (err) {
      if (err instanceof ApiError && err.field && ["businessName", "email", "phone"].includes(err.field)) {
        setGateErrors({ [err.field as LeadField]: err.message });
        return { field: err.field as LeadField };
      }
      throw err;
    }
  };

  /** Forget the saved lead, keeping what is typed: the business's fields show again. */
  const dropLead = () => {
    saveLead(team, null);
    setLead(null);
  };

  const startOver = () => {
    dropLead();
    setGate({ businessName: "", email: "", phone: "" });
    setDraft((d) => ({ ...blankBusinessDraft(), filmStyle: d.filmStyle }));
    setLogoPreview(null);
    setPendingLogo(null);
    setCreated(null);
    createdKey.current = null;
    requestAnimationFrame(() => document.getElementById("lead-name")?.focus());
  };

  // ——— The logo ———

  const pickLogo = async (file: File | undefined) => {
    if (!file) return;
    setLogoError("");
    setLogoBusy(true);
    try {
      const prepared = await prepareLogo(file);
      setLogoPreview(prepared.previewUrl);
      // Uploaded with the greeting, unless the business's details are already saved.
      setPendingLogo(prepared.blob);
      update({ logoId: undefined, logoUrl: undefined });
      if (lead) {
        const { logoId, logoUrl } = await uploadLogo(prepared.blob, lead.token);
        setPendingLogo(null);
        update({ logoId, logoUrl });
        if (!team) track("business_logo");
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) dropLead(); // kept as pending; uploaded with the greeting
      else {
        setLogoPreview(null);
        setPendingLogo(null);
        setLogoError(err instanceof LogoError || err instanceof ApiError ? err.message : "We couldn't use that logo. Try another file.");
      }
    } finally {
      setLogoBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const removeLogo = () => {
    setLogoPreview(null);
    setPendingLogo(null);
    update({ logoId: undefined, logoUrl: undefined });
    setLogoError("");
  };

  // ——— The wish ———

  const chooseStyle = (style: WishStyle) => {
    setWishIndex(0);
    update({ style, message: BUSINESS_WISHES[style][0], edited: false });
  };
  const onStyleKey = (e: React.KeyboardEvent, style: WishStyle) => {
    const by = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!by) return;
    e.preventDefault();
    const next = WISH_STYLES[(WISH_STYLES.indexOf(style) + by + WISH_STYLES.length) % WISH_STYLES.length];
    chooseStyle(next);
    requestAnimationFrame(() => document.getElementById(`bstyle-${next}`)?.focus());
  };
  const anotherWish = () => {
    const wishes = BUSINESS_WISHES[draft.style];
    const next = (wishIndex + 1) % wishes.length;
    setWishIndex(next);
    update({ message: wishes[next], edited: false });
  };

  // ——— Step 3: the preview, with its music ———

  const [previewKey, setPreviewKey] = useState(0);
  const musicRef = useRef<MusicPlayer | null>(null);
  const [music, setMusic] = useState<"off" | "loading" | "on">("off");
  // the score follows the film as it stands (a style without fireworks plays none)
  const sceneRef = useRef(sceneData);
  sceneRef.current = sceneData;
  // Compose the score ahead of time so "Play with music" starts at once; it stops when the preview is left.
  useEffect(() => {
    if (screen !== "preview") return;
    const idle = setTimeout(() => void midnightFilm.renderMusic(sceneRef.current).catch(() => undefined), 1500);
    return () => {
      clearTimeout(idle);
      musicRef.current?.stop();
      setMusic("off");
    };
  }, [screen]);
  useEffect(
    () => () => {
      musicRef.current?.close();
      musicRef.current = null;
    },
    [],
  );

  const replay = () => {
    setPreviewKey((k) => k + 1);
    if (music === "on") void musicRef.current?.play(0);
  };

  const toggleMusic = async () => {
    if (music === "on") {
      musicRef.current?.stop();
      setMusic("off");
      return;
    }
    if (!musicRef.current) musicRef.current = new MusicPlayer(() => midnightFilm.renderMusic(sceneRef.current));
    musicRef.current.unlock(); // inside the tap, before any await
    setMusic("loading");
    try {
      await midnightFilm.renderMusic(sceneRef.current);
      setMusic("on");
      setPreviewKey((k) => k + 1);
      void musicRef.current?.play(0);
    } catch {
      setMusic("off");
    }
  };

  // ——— Step 3 → 4: save the details, upload the logo, make the greeting ———

  const create = async () => {
    if (stage !== "idle" || logoBusy) return;
    const problem = checkBusiness() ?? checkGreeting();
    if (problem) {
      go(problem.screen, problem.focus);
      return;
    }
    // Back from step 4 with nothing changed: the same greeting, not a second one.
    if (created && !pendingLogo && createdKey.current === draftKey(draft)) {
      go("share");
      return;
    }
    const message = cleanText(draft.message, LIMITS.messageMax) || BUSINESS_WISHES[draft.style][0];
    const senderName = cleanText(draft.sender, LIMITS.senderMax);
    const email = draft.email.trim();
    setSaveError("");
    try {
      const theLead = await ensureLead();
      if ("field" in theLead) {
        setStage("idle");
        go("business", LEAD_FIELD_ID[theLead.field]);
        return;
      }
      let logoId = draft.logoId;
      if (pendingLogo && !logoId) {
        setStage("logo");
        const up = await uploadLogo(pendingLogo, theLead.token);
        logoId = up.logoId;
        setPendingLogo(null);
        update({ logoId: up.logoId, logoUrl: up.logoUrl });
        if (!team) track("business_logo");
      }
      setStage("greeting");
      const greeting = await createGreeting({
        recipientName: recipient,
        message,
        style: draft.style,
        seed: draft.seed,
        occasion: "newyear",
        look: filmStyleLook(draft.filmStyle),
        ...(senderName ? { senderName } : {}),
        branding: {
          leadToken: theLead.token,
          businessName: displayName,
          ...(email ? { businessEmail: email } : {}),
          showEmail: draft.showEmail && Boolean(email),
          ...(logoId ? { logoId } : {}),
        },
      });
      if (!team) track("business_created");
      rememberMine(greeting.id);
      createdKey.current = draftKey({ ...draft, logoId });
      setCreated(greeting);
      setStage("idle");
      go("share", undefined, greeting);
    } catch (err) {
      setStage("idle");
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        // The saved details are gone (another tab started over): the business's fields show again, filled in.
        dropLead();
        go("business", "lead-name");
        setSaveError("Check your business details, then try again.");
        return;
      }
      if (err instanceof ApiError && /logo/i.test(err.message)) {
        removeLogo();
        setLogoError(err.message);
        go("business", "logo-pick");
        return;
      }
      setSaveError(err instanceof Error ? err.message : "We couldn't make the greeting. Please try again.");
    }
  };

  // ——— Step 4 ———

  const openGreeting = () => {
    if (!created) return;
    navigate(greetingPath(created.id, created.branding?.businessName), { greeting: created, fresh: true, skippable: repeatRef.current });
  };

  // Same business, logo, style and wish; a new name and a new seed: the quick way to make many.
  const another = () => {
    if (!team) track("create_another");
    repeatRef.current = true;
    update({ name: "", seed: randomSeed() });
    setNameError("");
    go("greeting", "recipient");
  };

  /** Enter in a field, or the step's gold button. */
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (screen === "film") go("business");
    else if (screen === "business") advance("greeting");
    else if (screen === "greeting") advance("preview");
    else if (screen === "preview") void create();
  };

  if (team && !teamKey) return <TeamKeyGate onKey={setTeamKey} />;

  const msgLeft = LIMITS.messageMax - draft.message.length;
  const showEmailOn = draft.showEmail && Boolean(draft.email.trim());
  const from = cleanText(draft.sender, LIMITS.senderMax);
  // The film signs off with the business's name; a "From" that only repeats it isn't drawn twice.
  const signed = Boolean(from) && from.toLowerCase() !== displayName.trim().toLowerCase();
  const forms = screen === "business" || screen === "greeting";

  return (
    <div className="relative min-h-dvh overflow-x-clip bg-night-950">
      {/* The night behind the page, dressed for the chosen film style; the films play in their own frames. */}
      <div className={`pointer-events-none absolute inset-0 transition-opacity ${skyDip ? "opacity-30 duration-150" : "opacity-100 duration-500"}`}>
        <SceneCanvas mode="stage" film={midnightFilm} data={skyData} stageRef={stageRef} asideRef={asideRef} stageKey={stageKey} />
      </div>
      {/* Behind the forms the night steps back, so the fields read clearly. */}
      <div aria-hidden="true" className={`pointer-events-none absolute inset-0 bg-night-950 transition-opacity duration-500 ${forms ? "opacity-50" : "opacity-0"}`} />

      <main
        className={`relative mx-auto flex w-full max-w-[30rem] flex-col px-6 pt-[max(1rem,env(safe-area-inset-top))] md:max-w-[34rem] ${screen === "film" ? "lg:max-w-[64rem]" : ""} ${screen === "share" || screen === "film" ? "pb-16" : "pb-40 md:pb-16"}`}
      >
        {/* On a computer the film step is wider; the step list keeps its width, in line with the heading. */}
        <div className="lg:max-w-[31rem]">
          <StepRail step={step} onGo={(s) => go(s)} />
        </div>

        <form onSubmit={submit} noValidate className="mt-6">
          <div key={screen} className="swap-in">
            {screen === "film" && (
              // A phone: the heading, the film, then the style's words with the gold button right under them.
              // A computer: the words and the button beside the film, so all of it is on the first screen,
              // centred in the window's height below the step list (up to a point on very tall screens).
              <div className="flex flex-col lg:grid lg:min-h-[min(calc(100dvh-6.5rem),44rem)] lg:grid-cols-[minmax(0,1fr)_auto] lg:grid-rows-[1fr_auto_auto_1fr] lg:gap-x-16">
                <div className="lg:col-start-1 lg:row-start-2">
                  <ScreenHead hero eyebrow={team ? "Team · on a business's behalf" : "For businesses · free"} title={team ? "A business's New Year film" : "Your New Year film, with your logo"}>
                    Pick a style. Every one turns 2026 into 2027, then shows your logo.
                  </ScreenHead>
                </div>

                {/* Ten ways for 2026 to turn into 2027 before the logo; Previous and Next play each one. */}
                <section aria-label="Film style" className="mt-5 lg:col-start-2 lg:row-span-4 lg:row-start-1 lg:mt-0 lg:self-center">
                  <div ref={stageRef} className="flex items-center justify-center gap-3">
                    <StyleArrow dir={-1} label={`Previous style: ${FILM_STYLES[(styleIndex + FILM_STYLES.length - 1) % FILM_STYLES.length].name}`} onClick={() => stepStyle(-1)} />
                    <div className={`${FILM_FRAME} rounded-[1rem] ${FILM_BOX}`}>
                      <FilmPreview data={previewData} playKey={styleIndex} label={`The ${filmStyle.name} film: ${filmStyleLine(filmStyle.id, previewData.branding.businessName)}`} />
                      <span aria-hidden="true" className="star-ring pointer-events-none absolute inset-0 rounded-[1rem]" />
                    </div>
                    <StyleArrow dir={1} label={`Next style: ${FILM_STYLES[(styleIndex + 1) % FILM_STYLES.length].name}`} onClick={() => stepStyle(1)} />
                  </div>
                </section>

                {/* The style being shown, and the button that chooses it: one gold action, beside what it acts on. */}
                <div ref={asideRef} className="mt-3 flex flex-col items-center text-center lg:col-start-1 lg:row-start-3 lg:mt-8 lg:max-w-[31rem] lg:items-start lg:border-t lg:border-starlight/15 lg:pt-7 lg:text-left">
                  <div aria-live="polite" className="flex flex-col items-center lg:items-start">
                    <p className="text-[0.85rem] tabular-nums text-ink-faint">
                      Style {styleIndex + 1} of {FILM_STYLES.length}
                    </p>
                    <p className="mt-0.5 font-display text-[1.5rem] font-semibold leading-tight text-starlight lg:text-[2rem]">{filmStyle.name}</p>
                    <p className="mt-1 max-w-[34ch] text-[0.95rem] leading-snug text-ink-dim text-pretty lg:max-w-[40ch] lg:text-[1rem]">{filmStyle.line}</p>
                  </div>
                  <div className="mt-4 flex w-full flex-col items-center gap-2 lg:mt-6 lg:w-auto lg:flex-row lg:gap-4">
                    <Button type="submit" variant="flame" className="w-full max-w-[24rem] lg:w-auto">
                      Choose this style
                      <ChevronRight className="size-5" strokeWidth={2} aria-hidden="true" />
                    </Button>
                    <p className="text-[0.88rem] text-ink-faint">{team ? "Next: the business's details" : "Next: your business details"}</p>
                  </div>
                </div>
              </div>
            )}

            {screen === "business" && (
              <>
                <ScreenHead eyebrow="Your details · 1 of 2" title="Your business">
                  {team ? "The business's details, its logo, and how its name shows on the film." : "Who the film is from, and how your name shows on it."}
                </ScreenHead>

                <div className="relative mt-8 flex flex-col gap-9">
                  <StageMark stageRef={stageRef} />

                  {/* The lead gate */}
                  <section aria-labelledby="sec-business">
                    <h2 id="sec-business" className="text-[1.08rem] font-semibold text-ink">
                      {team ? "The business" : "Tell us about your business"}
                    </h2>
                    {lead ? (
                      <div className="swap-in mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                        <p className="flex min-w-0 items-center gap-2 text-[1rem] text-ink">
                          <Check className="size-4 shrink-0 text-gold" strokeWidth={2.2} aria-hidden="true" />
                          <span className="min-w-0 truncate">
                            <span className="font-semibold">{lead.businessName}</span>
                            {lead.email ? <span className="text-ink-dim"> · {lead.email}</span> : null}
                          </span>
                        </p>
                        <button type="button" onClick={startOver} className="-my-2 py-2 text-[0.9rem] text-ink-dim underline underline-offset-4 hover:text-starlight">
                          {team ? "Another business" : "Not your business? Start again"}
                        </button>
                      </div>
                    ) : (
                      <div className="mt-2 flex flex-col gap-5">
                        <p className="text-[0.95rem] leading-snug text-ink-dim">
                          {team ? "The business's name. Email and phone if you have them." : "So we know who the film is from, and can reach you about it."}
                        </p>
                        <GateField
                          id="lead-name"
                          label="Business name"
                          value={gate.businessName}
                          max={BUSINESS_LIMITS.leadNameMax}
                          error={gateErrors.businessName}
                          autoComplete="organization"
                          placeholder="Apex Studio"
                          onChange={(v) => setGateField("businessName", v)}
                        />
                        <GateField
                          id="lead-email"
                          label={team ? "Email (optional)" : "Email"}
                          type="email"
                          inputMode="email"
                          value={gate.email}
                          max={BUSINESS_LIMITS.emailMax}
                          error={gateErrors.email}
                          autoComplete="email"
                          placeholder="hello@apexstudio.in"
                          required={!team}
                          onChange={(v) => setGateField("email", v)}
                        />
                        <GateField
                          id="lead-phone"
                          label={team ? "Phone (optional)" : "Phone"}
                          type="tel"
                          inputMode="tel"
                          value={gate.phone}
                          max={BUSINESS_LIMITS.phoneMax}
                          error={gateErrors.phone}
                          autoComplete="tel"
                          placeholder="+91 98765 43210"
                          required={!team}
                          onChange={(v) => setGateField("phone", v)}
                        />
                        {!team && (
                          <p className="text-[0.8rem] leading-snug text-ink-faint">
                            Interioring keeps these to talk to you about your film and our work. We don't share them.
                          </p>
                        )}
                      </div>
                    )}
                  </section>

                  <section aria-labelledby="sec-logo">
                    <h2 id="sec-logo" className="text-[1.08rem] font-semibold text-ink">
                      Your logo <span className="font-normal text-ink-faint">(optional)</span>
                    </h2>
                    <div
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragging(true);
                      }}
                      onDragLeave={() => setDragging(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setDragging(false);
                        void pickLogo(e.dataTransfer.files[0]);
                      }}
                      className={`mt-3 flex items-center gap-4 rounded-[1.25rem] p-3 transition-[background-color,box-shadow] duration-300 ${
                        dragging ? "bg-night-700/60 [box-shadow:inset_0_0_0_1.5px_var(--color-gold)]" : "star-ring bg-night-900/40"
                      }`}
                    >
                      <div
                        className={`grid size-[4.5rem] shrink-0 place-items-center overflow-hidden rounded-full ${
                          logoUrl ? "bg-[#f6f1e7] [box-shadow:0_0_0_2.5px_var(--color-gold),0_0_18px_-2px_color-mix(in_srgb,var(--color-gold)_55%,transparent)]" : "logo-well"
                        }`}
                      >
                        {logoUrl ? (
                          <img src={logoUrl} alt="Your logo" className="size-[70%] object-contain" />
                        ) : (
                          <ImagePlus className="size-6 text-ink-dim" strokeWidth={1.6} aria-hidden="true" />
                        )}
                      </div>
                      <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
                        <div className="flex flex-wrap gap-x-1">
                          <button
                            id="logo-pick"
                            type="button"
                            disabled={logoBusy}
                            onClick={() => fileRef.current?.click()}
                            className="-mx-1 inline-flex min-h-10 items-center gap-1.5 rounded-full px-1 text-[1rem] font-semibold text-ink underline-offset-4 hover:text-starlight hover:underline disabled:opacity-60"
                          >
                            <Upload className="size-4" strokeWidth={1.8} aria-hidden="true" />
                            {logoBusy ? "Preparing your logo…" : logoUrl ? "Replace logo" : "Choose a file"}
                          </button>
                          {logoUrl && !logoBusy && (
                            <button
                              type="button"
                              onClick={removeLogo}
                              className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-2 text-[0.92rem] text-ink-dim underline-offset-4 hover:text-starlight hover:underline"
                            >
                              <Trash2 className="size-4" strokeWidth={1.8} aria-hidden="true" />
                              Remove
                            </button>
                          )}
                        </div>
                        <p className="text-[0.85rem] leading-snug text-ink-faint">
                          <span className="hidden sm:inline">Or drop it here. </span>PNG, JPG, WebP or SVG, up to 2 MB. A transparent background looks best.
                        </p>
                      </div>
                      <input
                        ref={fileRef}
                        type="file"
                        accept={LOGO_ACCEPT}
                        className="sr-only"
                        tabIndex={-1}
                        aria-hidden="true"
                        onChange={(e) => void pickLogo(e.target.files?.[0])}
                      />
                    </div>
                    <p role="alert" className={`text-[0.9rem] ${logoError ? "mt-2 text-alert" : ""}`}>
                      {logoError}
                    </p>
                  </section>

                  <section aria-labelledby="sec-brand">
                    <h2 id="sec-brand" className="text-[1.08rem] font-semibold text-ink">
                      On the greeting
                    </h2>
                    <label htmlFor="display-name" className="mt-3 block text-[0.9rem] text-ink-dim">
                      Business name
                    </label>
                    <div className={`star-edge mt-1 pb-2 ${displayError ? "is-invalid" : ""}`}>
                      <input
                        id="display-name"
                        value={draft.displayName}
                        maxLength={BUSINESS_LIMITS.displayNameMax}
                        autoComplete="organization"
                        aria-required="true"
                        aria-invalid={Boolean(displayError)}
                        aria-describedby={displayError ? "display-error" : undefined}
                        onChange={(e) => {
                          const displayName = e.target.value;
                          setDisplayError("");
                          setDraft((d) => ({ ...d, displayName, ...(d.senderTouched ? {} : { sender: cleanText(displayName, LIMITS.senderMax) }) }));
                        }}
                        className={field}
                      />
                    </div>
                    <p id="display-error" role="alert" className={`text-[0.9rem] ${displayError ? "mt-2 text-alert" : ""}`}>
                      {displayError}
                    </p>

                    <label htmlFor="display-email" className="mt-5 block text-[0.9rem] text-ink-dim">
                      Email
                    </label>
                    <div className="star-edge mt-1 pb-2">
                      <input
                        id="display-email"
                        type="email"
                        inputMode="email"
                        value={draft.email}
                        maxLength={BUSINESS_LIMITS.emailMax}
                        autoComplete="email"
                        placeholder="hello@apexstudio.in"
                        onChange={(e) => update({ email: e.target.value })}
                        className={field}
                      />
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={showEmailOn}
                      disabled={!draft.email.trim()}
                      onClick={() => update({ showEmail: !draft.showEmail })}
                      className="group mt-3 inline-flex min-h-11 items-center gap-3 text-left text-[0.98rem] text-ink disabled:opacity-50"
                    >
                      <span
                        aria-hidden="true"
                        className={`relative h-7 w-12 shrink-0 rounded-full transition-[background-color,box-shadow] duration-300 ${
                          showEmailOn ? "bg-gold" : "star-ring bg-night-900/60"
                        }`}
                      >
                        <span
                          className={`absolute top-1 size-5 rounded-full transition-[transform,background-color] duration-300 ease-[var(--ease-spring)] ${
                            showEmailOn ? "translate-x-6 bg-night-950" : "translate-x-1 bg-ink-dim"
                          }`}
                        />
                      </span>
                      Show email on the greeting
                    </button>
                  </section>
                </div>
              </>
            )}

            {screen === "greeting" && (
              <>
                <ScreenHead eyebrow="Your details · 2 of 2" title="Your greeting">
                  Who it's for, the wish, and who it's from.
                </ScreenHead>

                <div className="relative mt-8 flex flex-col gap-9">
                  <StageMark stageRef={stageRef} />

                  <section aria-labelledby="sec-for">
                    <label id="sec-for" htmlFor="recipient" className="text-[1.08rem] font-semibold text-ink">
                      Who it's for
                    </label>
                    <div className={`star-edge mt-2 pb-2 ${nameError ? "is-invalid" : ""}`}>
                      <input
                        id="recipient"
                        aria-required="true"
                        value={draft.name}
                        maxLength={LIMITS.nameMax}
                        autoComplete="off"
                        autoCapitalize="words"
                        placeholder="A client's name, or everyone"
                        aria-invalid={Boolean(nameError)}
                        aria-describedby={nameError ? "for-error" : undefined}
                        onChange={(e) => {
                          update({ name: e.target.value });
                          if (nameError) setNameError("");
                        }}
                        className={`${field} text-[1.35rem]`}
                      />
                    </div>
                    <p id="for-error" role="alert" className={`text-[0.9rem] ${nameError ? "mt-2 text-alert" : ""}`}>
                      {nameError}
                    </p>
                    <p className="mt-3 text-[0.9rem] text-ink-dim">For a Status or a whole list:</p>
                    <div className="-mx-6 mt-1 flex gap-2 overflow-x-auto px-6 py-2 [scrollbar-width:none]">
                      {AUDIENCES.map((a) => {
                        const on = draft.name.trim() === a;
                        return (
                          <button
                            key={a}
                            type="button"
                            aria-pressed={on}
                            onClick={() => {
                              update({ name: a });
                              setNameError("");
                            }}
                            className={`min-h-11 shrink-0 rounded-full px-4 text-[0.95rem] font-medium transition-[transform,background-color,color,box-shadow] duration-300 ease-[var(--ease-spring)] active:scale-95 ${
                              on ? "bg-starlight text-night-950" : "star-ring text-ink-dim hover:scale-[1.04] hover:text-starlight"
                            }`}
                          >
                            {a}
                          </button>
                        );
                      })}
                    </div>
                  </section>

                  <section aria-labelledby="sec-wish">
                    <label id="sec-wish" htmlFor="wish" className="text-[1.08rem] font-semibold text-ink">
                      Your wish
                    </label>
                    <div role="radiogroup" aria-label="Wish style" className="-mx-6 mt-1.5 flex gap-2 overflow-x-auto px-6 py-2 [scrollbar-width:none]">
                      {WISH_STYLES.map((style) => {
                        const on = draft.style === style;
                        return (
                          <button
                            key={style}
                            id={`bstyle-${style}`}
                            type="button"
                            role="radio"
                            aria-checked={on}
                            tabIndex={on ? 0 : -1}
                            onClick={() => chooseStyle(style)}
                            onKeyDown={(e) => onStyleKey(e, style)}
                            className={`min-h-11 shrink-0 rounded-full px-4 text-[0.95rem] font-medium transition-[transform,background-color,color,box-shadow] duration-300 ease-[var(--ease-spring)] active:scale-95 ${
                              on
                                ? "bg-starlight text-night-950 shadow-[0_8px_22px_-12px_rgba(255,216,107,0.7)]"
                                : "star-ring text-ink-dim hover:scale-[1.05] hover:text-starlight"
                            }`}
                          >
                            {SHORT_STYLE[style]}
                          </button>
                        );
                      })}
                    </div>
                    <div className="star-edge mt-4 pb-2">
                      <textarea
                        id="wish"
                        ref={wishRef}
                        value={draft.message}
                        maxLength={LIMITS.messageMax}
                        rows={1}
                        placeholder="Write your own wish for 2027"
                        onChange={(e) => update({ message: e.target.value, edited: true })}
                        className="block w-full resize-none overflow-hidden bg-transparent text-[1.15rem] leading-[1.5] text-ink placeholder:text-ink-faint focus:outline-none"
                      />
                    </div>
                    <div className="mt-2 flex items-start justify-between gap-3 text-[0.9rem] text-ink-dim">
                      <span>{draft.message.trim() ? "Edit the wish to make it your own." : "Or pick a style above for one of ours."}</span>
                      <span className="shrink-0 tabular-nums" aria-live="polite">
                        {draft.message.length}/{LIMITS.messageMax}
                        <span className="sr-only">{msgLeft <= 20 ? `, ${msgLeft} left` : ""}</span>
                      </span>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button onClick={anotherWish}>
                        <RefreshCw className="size-4" strokeWidth={1.8} aria-hidden="true" />
                        Another wish
                      </Button>
                      <Button
                        variant="quiet"
                        onClick={() => {
                          update({ message: "", edited: true });
                          wishRef.current?.focus();
                        }}
                      >
                        <PencilLine className="size-4" strokeWidth={1.8} aria-hidden="true" />
                        Start from blank
                      </Button>
                    </div>
                  </section>

                  <section aria-labelledby="sec-from">
                    <label id="sec-from" htmlFor="sender" className="text-[1.08rem] font-semibold text-ink">
                      From
                    </label>
                    <div className="star-edge mt-2 pb-2">
                      <input
                        id="sender"
                        value={draft.sender}
                        maxLength={LIMITS.senderMax}
                        autoCapitalize="words"
                        enterKeyHint="next"
                        placeholder={displayName || "Your business"}
                        onChange={(e) => update({ sender: e.target.value, senderTouched: true })}
                        className={field}
                      />
                    </div>
                    <p className="mt-2 text-[0.9rem] text-ink-dim">
                      {signed
                        ? `Signed under the wish: “With love, ${from}”.`
                        : "The greeting ends “Warm New Year wishes from” your business. Add a person or team here to sign the wish too."}
                    </p>
                  </section>
                </div>
              </>
            )}

            {screen === "preview" && (
              <>
                <ScreenHead eyebrow="Preview" title="Check your film">
                  This is what {recipient || "they"} will see.
                </ScreenHead>

                <div ref={stageRef} className="mt-6 flex items-center justify-center">
                  <div className={`${FILM_FRAME} rounded-[1.1rem] ${BIG_BOX}`}>
                    <FilmPreview
                      data={sceneData}
                      playKey={previewKey}
                      onLoop={() => {
                        if (music === "on") void musicRef.current?.play(0);
                      }}
                      label={`Your greeting for ${recipient}, in the ${filmStyle.name} style: ${filmStyleLine(filmStyle.id, displayName)} Then the wish "${draft.message}".`}
                    />
                    <span aria-hidden="true" className="star-ring pointer-events-none absolute inset-0 rounded-[1.1rem]" />
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                  <Button variant="quiet" onClick={replay}>
                    <RotateCcw className="size-4" strokeWidth={1.8} aria-hidden="true" />
                    Replay
                  </Button>
                  <Button onClick={() => void toggleMusic()} disabled={music === "loading"}>
                    {music === "on" ? (
                      <VolumeX className="size-4" strokeWidth={1.8} aria-hidden="true" />
                    ) : (
                      <Music2 className="size-4" strokeWidth={1.8} aria-hidden="true" />
                    )}
                    {music === "on" ? "Music off" : music === "loading" ? "Tuning…" : "Play with music"}
                  </Button>
                </div>

                <dl className="star-ring mt-7 flex flex-col rounded-[1.25rem] bg-night-900/45 px-4">
                  <SummaryRow term="Film" change="Change the film style" onChange={() => go("film")}>
                    {filmStyle.name}
                  </SummaryRow>
                  <SummaryRow term="From" change="Change your business details" onChange={() => go("business", "display-name")}>
                    <span className="flex min-w-0 items-center gap-2">
                      {logoUrl && (
                        <span className="grid size-7 shrink-0 place-items-center overflow-hidden rounded-full bg-[#f6f1e7]">
                          <img src={logoUrl} alt="" className="size-[72%] object-contain" />
                        </span>
                      )}
                      <span className="min-w-0 [overflow-wrap:anywhere]">
                        {displayName}
                        {showEmailOn && <span className="text-ink-dim"> · {draft.email.trim()}</span>}
                      </span>
                    </span>
                  </SummaryRow>
                  <SummaryRow term="For" change="Change who it's for" onChange={() => go("greeting", "recipient")}>
                    {recipient}
                  </SummaryRow>
                  <SummaryRow term="Wish" change="Change the wish" onChange={() => go("greeting", "wish")}>
                    <span className="line-clamp-3">{cleanText(draft.message, LIMITS.messageMax) || BUSINESS_WISHES[draft.style][0]}</span>
                  </SummaryRow>
                  {signed && (
                    <SummaryRow term="Signed" change="Change who signs it" onChange={() => go("greeting", "sender")}>
                      With love, {from}
                    </SummaryRow>
                  )}
                </dl>
              </>
            )}

            {screen === "share" && created && (
              <>
                <ScreenHead eyebrow="Share" title="Your film is ready">
                  For {created.recipientName}. Send it on WhatsApp, or save it for your Status.
                </ScreenHead>
                <ShareStep
                  key={created.id}
                  greeting={created}
                  team={team}
                  stageRef={stageRef}
                  previewBox={PICK_BOX}
                  onBack={back}
                  onEdit={() => go("business")}
                  onAnother={another}
                  onOpen={openGreeting}
                />
              </>
            )}
          </div>

          {/* One gold button per step. On a phone it rides at the foot of the screen; on a computer it follows the form.
              The film step has its own, under the style being shown. */}
          {screen !== "share" && screen !== "film" && (
            <StepBar onBack={back} error={saveError}>
              <Button
                type="submit"
                variant="flame"
                className="min-w-0 flex-1 whitespace-nowrap px-5"
                disabled={(screen === "business" && logoBusy) || (screen === "preview" && (stage !== "idle" || logoBusy))}
                aria-busy={screen === "preview" && stage !== "idle"}
              >
                {screen === "business" ? (
                  logoBusy ? (
                    "Preparing your logo…"
                  ) : (
                    <>
                      Next: your greeting
                      <ChevronRight className="size-5" strokeWidth={2} aria-hidden="true" />
                    </>
                  )
                ) : screen === "greeting" ? (
                  <>
                    Next: preview
                    <ChevronRight className="size-5" strokeWidth={2} aria-hidden="true" />
                  </>
                ) : stage === "lead" ? (
                  "Saving your details…"
                ) : stage === "logo" ? (
                  "Uploading your logo…"
                ) : stage === "greeting" ? (
                  "Striking midnight…"
                ) : logoBusy ? (
                  "Preparing your logo…"
                ) : saveError ? (
                  "Try again"
                ) : (
                  "Save and share"
                )}
              </Button>
            </StepBar>
          )}
        </form>

        {team && <LeadsPanel teamKey={teamKey} onDenied={() => setTeamKey("")} />}

        <footer className="mt-12 flex flex-col items-start gap-3">
          <MakerMark />
          <p className="max-w-[44ch] text-[0.8rem] leading-snug text-ink-faint">
            Greetings and logos are kept for 45 days. Want one made for you, or a film for your whole client list?{" "}
            <a href="https://www.interioring.com" target="_blank" rel="noopener" className="underline underline-offset-4 hover:text-ink">
              Talk to Interioring
            </a>
            .
          </p>
        </footer>
      </main>
    </div>
  );
}

/** The four steps. Done steps can be gone back to; the one being worked on is lit champagne. */
function StepRail({ step, onGo }: { step: 1 | 2 | 3 | 4; onGo: (screen: Screen) => void }) {
  return (
    <nav aria-label="Steps">
      <ol className="flex items-center gap-2">
        {STEPS.map((s, i) => {
          const done = s.n < step;
          const current = s.n === step;
          return (
            <li key={s.n} className="flex min-w-0 flex-1 items-center gap-2 last:flex-none" aria-current={current ? "step" : undefined}>
              {done ? (
                <button
                  type="button"
                  onClick={() => onGo(s.screen)}
                  aria-label={`Back to step ${s.n}: ${s.label}`}
                  className="group -m-1.5 inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full p-1.5"
                >
                  <StepNumber n={s.n} />
                  <span className="sr-only text-[0.85rem] font-medium text-ink-dim transition-colors group-hover:text-starlight min-[400px]:not-sr-only">{s.label}</span>
                </button>
              ) : (
                <span className="inline-flex min-h-8 shrink-0 items-center gap-2">
                  <StepNumber n={s.n} active={current} />
                  <span className={`text-[0.85rem] font-medium ${current ? "text-ink" : "sr-only text-ink-faint min-[400px]:not-sr-only"}`}>
                    {current && <span className="sr-only">Step {s.n} of 4: </span>}
                    {s.label}
                  </span>
                </span>
              )}
              {i < STEPS.length - 1 && <span aria-hidden="true" className={`h-px min-w-3 flex-1 ${done ? "bg-starlight/35" : "bg-starlight/15"}`} />}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** A screen's heading: it takes focus when the screen opens, so a screen reader starts there. */
function ScreenHead({ eyebrow, title, hero = false, children }: { eyebrow: string; title: string; hero?: boolean; children?: React.ReactNode }) {
  return (
    <header>
      <p className="text-[0.82rem] font-semibold uppercase tracking-[0.16em] text-ink-faint">{eyebrow}</p>
      <h1
        id="screen-title"
        tabIndex={-1}
        className={`mt-2 font-display font-semibold tracking-[-0.02em] text-starlight text-balance focus:outline-none ${
          hero ? "text-[2rem] leading-[1.03] min-[400px]:text-[2.25rem] sm:text-[3rem] sm:leading-[1]" : "text-[2.15rem] leading-[1.02] sm:text-[2.5rem]"
        }`}
      >
        {title}
      </h1>
      {children && <p className="mt-3 max-w-[36ch] text-[1.02rem] leading-snug text-ink-dim text-pretty">{children}</p>}
    </header>
  );
}

/** Where the night is drawn on the details screens: a box the picker's size, out of sight at the top. */
function StageMark({ stageRef }: { stageRef: React.RefObject<HTMLDivElement | null> }) {
  return (
    <div ref={stageRef} aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 flex justify-center">
      <div className={`aspect-[9/16] ${FILM_BOX}`} />
    </div>
  );
}

/** Back, and the step's gold button: at the foot of the screen on a phone, after the form on a computer. */
function StepBar({ onBack, error, children }: { onBack?: () => void; error?: string; children: React.ReactNode }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-10 bg-[linear-gradient(to_top,rgba(8,12,28,0.97)_42%,rgba(8,12,28,0))] px-6 pt-12 pb-[max(1rem,env(safe-area-inset-bottom))] md:static md:mt-10 md:bg-none md:p-0">
      <div className="pointer-events-auto mx-auto flex w-full max-w-[30rem] flex-col gap-2 md:max-w-none">
        {error && (
          <p role="alert" className="text-center text-[0.92rem] text-alert">
            {error}
          </p>
        )}
        <div className="flex items-center gap-2.5">
          {onBack && (
            <Button onClick={onBack} className="min-h-14 shrink-0 px-4">
              <ChevronLeft className="size-[1.1rem]" strokeWidth={1.8} aria-hidden="true" />
              Back
            </Button>
          )}
          {children}
        </div>
      </div>
    </div>
  );
}

/** A line of the preview's summary, with the way back to change it. */
function SummaryRow({ term, change, onChange, children }: { term: string; change: string; onChange: () => void; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 border-b border-starlight/10 py-3 last:border-b-0">
      <dt className="w-14 shrink-0 pt-0.5 text-[0.85rem] text-ink-faint">{term}</dt>
      <dd className="flex min-w-0 flex-1 items-start justify-between gap-3 text-[0.98rem] leading-snug text-ink">
        <span className="min-w-0">{children}</span>
        <button
          type="button"
          onClick={onChange}
          aria-label={change}
          className="-my-2.5 inline-flex min-h-11 shrink-0 items-center text-[0.88rem] text-ink-dim underline underline-offset-4 hover:text-starlight"
        >
          Change
        </button>
      </dd>
    </div>
  );
}

/** Previous / Next in the film-style picker: a starlight ring with a chevron. */
function StyleArrow({ dir, label, onClick }: { dir: -1 | 1; label: string; onClick: () => void }) {
  const Icon = dir < 0 ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="star-ring grid size-12 shrink-0 place-items-center rounded-full bg-night-950/50 text-ink backdrop-blur-[2px] transition-[transform,color,background-color] duration-300 ease-[var(--ease-spring)] hover:scale-[1.06] hover:bg-night-900/60 hover:text-starlight active:scale-95"
    >
      <Icon className="size-5" strokeWidth={1.8} aria-hidden="true" />
    </button>
  );
}

function GateField(props: {
  id: string;
  label: string;
  value: string;
  max: number;
  error?: string;
  type?: string;
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
  autoComplete?: string;
  placeholder?: string;
  required?: boolean;
  enterKeyHint?: React.InputHTMLAttributes<HTMLInputElement>["enterKeyHint"];
  inputRef?: React.RefObject<HTMLInputElement | null>;
  onChange: (value: string) => void;
}) {
  const { id, label, value, max, error, required = true } = props;
  return (
    <div>
      <label htmlFor={id} className="block text-[0.9rem] text-ink-dim">
        {label}
      </label>
      <div className={`star-edge mt-1 pb-2 ${error ? "is-invalid" : ""}`}>
        <input
          id={id}
          ref={props.inputRef}
          type={props.type ?? "text"}
          inputMode={props.inputMode}
          value={value}
          maxLength={max}
          autoComplete={props.autoComplete}
          placeholder={props.placeholder}
          enterKeyHint={props.enterKeyHint ?? "next"}
          aria-required={required}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={(e) => props.onChange(e.target.value)}
          className={field}
        />
      </div>
      <p id={`${id}-error`} role="alert" className={`text-[0.9rem] ${error ? "mt-2 text-alert" : ""}`}>
        {error}
      </p>
    </div>
  );
}

/** /team without a key: ask for it once for the session; the server checks it. */
function TeamKeyGate({ onKey }: { onKey: (key: string) => void }) {
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const open = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!key.trim()) {
      setErr("Enter the team key.");
      return;
    }
    setBusy(true);
    setErr("");
    try {
      await fetchLeads(key.trim());
      try {
        sessionStorage.setItem(TEAM_KEY_KEY, key.trim());
      } catch {
        // storage unavailable
      }
      onKey(key.trim());
    } catch (error) {
      setErr(error instanceof ApiError && error.status === 401 ? "That team key isn't right." : error instanceof Error ? error.message : "We couldn't check the key.");
    } finally {
      setBusy(false);
    }
  };
  useEffect(() => {
    document.title = "Team · Business greetings · New Year 2027";
  }, []);
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[26rem] flex-col justify-center px-6">
      <form onSubmit={open} noValidate className="rise-in flex flex-col gap-4">
        <h1 className="font-display text-[2.2rem] font-semibold leading-none text-starlight">Team</h1>
        <p className="text-[0.98rem] text-ink-dim">Business greetings and leads. Enter the team key to open.</p>
        <label htmlFor="team-key" className="sr-only">
          Team key
        </label>
        <div className={`star-edge pb-2 ${err ? "is-invalid" : ""}`}>
          <input
            id="team-key"
            type="password"
            autoComplete="current-password"
            value={key}
            onChange={(e) => setKey(e.target.value)}
            aria-invalid={Boolean(err)}
            aria-describedby="team-key-error"
            className={field}
            placeholder="Team key"
          />
        </div>
        <p id="team-key-error" role="alert" className={err ? "text-[0.9rem] text-alert" : ""}>
          {err}
        </p>
        <Button type="submit" variant="flame" disabled={busy} aria-busy={busy}>
          {busy ? "Checking…" : "Open"}
        </Button>
      </form>
    </main>
  );
}

function saveFile(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/** The team's list of leads, with their greetings, and exports. */
function LeadsPanel({ teamKey, onDenied }: { teamKey: string; onDenied: () => void }) {
  const [leads, setLeads] = useState<TeamLead[] | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const load = async () => {
    setBusy(true);
    setErr("");
    try {
      setLeads((await fetchLeads(teamKey)).leads);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        try {
          sessionStorage.removeItem(TEAM_KEY_KEY);
        } catch {
          // ignore
        }
        onDenied();
      } else setErr(error instanceof Error ? error.message : "We couldn't load the leads.");
    } finally {
      setBusy(false);
    }
  };
  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [teamKey]);
  const day = new Date().toISOString().slice(0, 10);
  const fmt = (ms: number) => new Date(ms).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
  return (
    <section aria-labelledby="leads-title" className="mt-16">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 id="leads-title" className="font-display text-[1.8rem] font-semibold leading-none text-starlight">
          Leads {leads ? <span className="font-ui text-[1rem] font-medium text-ink-dim">({leads.length})</span> : null}
        </h2>
        <div className="flex flex-wrap gap-2">
          <Button variant="quiet" onClick={() => void load()} disabled={busy}>
            <RefreshCw className="size-4" strokeWidth={1.8} aria-hidden="true" />
            Refresh
          </Button>
          <Button
            onClick={async () => {
              try {
                saveFile(await fetchLeadsCsv(teamKey), `business-leads-${day}.csv`);
              } catch (error) {
                setErr(error instanceof Error ? error.message : "We couldn't export the leads.");
              }
            }}
          >
            <Download className="size-4" strokeWidth={1.8} aria-hidden="true" />
            CSV
          </Button>
          <Button
            disabled={!leads}
            onClick={() => leads && saveFile(new Blob([JSON.stringify(leads, null, 2)], { type: "application/json" }), `business-leads-${day}.json`)}
          >
            <Download className="size-4" strokeWidth={1.8} aria-hidden="true" />
            JSON
          </Button>
        </div>
      </div>
      <p role="alert" className={err ? "mt-3 text-[0.9rem] text-alert" : ""}>
        {err}
      </p>
      {leads && leads.length === 0 && <p className="mt-4 text-ink-dim">No leads yet. They appear here as businesses pass step 1.</p>}
      <ol className="mt-4 flex flex-col">
        {leads?.map((l) => (
          <li key={l.id} className="star-edge flex flex-col gap-1 py-4">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
              <span className="text-[1.08rem] font-semibold text-ink">{l.businessName}</span>
              <span className="text-[0.82rem] text-ink-faint tabular-nums">
                {fmt(l.createdAt)} · {l.source}
              </span>
            </div>
            <span className="text-[0.92rem] text-ink-dim [overflow-wrap:anywhere]">
              {[l.email, l.phone].filter(Boolean).join(" · ") || "No contact details"}
            </span>
            {l.sourceGreetingId && (
              <a href={href(`/g/${l.sourceGreetingId}`)} target="_blank" rel="noopener" className="w-fit text-[0.85rem] text-ink-faint underline underline-offset-4 hover:text-ink">
                Came from greeting {l.sourceGreetingId}
              </a>
            )}
            {l.greetings.length > 0 && (
              <ul className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[0.88rem]">
                {l.greetings.map((g) => (
                  <li key={g.id}>
                    <a href={g.url} target="_blank" rel="noopener" className={`underline underline-offset-4 hover:text-starlight ${g.live ? "text-ink" : "text-ink-faint line-through"}`}>
                      For {g.recipientName}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
