import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronLeft, ChevronRight, Download, ImagePlus, PencilLine, RefreshCw, Trash2, Upload } from "lucide-react";
import { LIMITS, WISH_STYLES, cleanText, greetingPath, type WishStyle } from "../../shared/greeting.ts";
import { AUDIENCES, BUSINESS_LIMITS, validateLeadInput, type LeadField } from "../../shared/business.ts";
import { BUSINESS_WISHES } from "../../shared/businessWishes.ts";
import { DEFAULT_FILM_STYLE, FILM_STYLES, filmStyleLine, filmStyleLook, isFilmStyleId } from "../../shared/filmStyles.ts";
import { FilmPreview } from "../components/FilmPreview.tsx";
import { SceneCanvas } from "../components/SceneCanvas.tsx";
import { Button, MakerMark, StepNumber } from "../components/ui.tsx";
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
import { LOGO_ACCEPT, LogoError, prepareLogo } from "../lib/logoFile.ts";
import { rememberMine } from "../lib/mine.ts";
import { navigate } from "../lib/router.ts";
import { midnightFilm } from "../midnight/film.ts";
import { nightLook } from "../midnight/ambience.ts";

const SHORT_STYLE: Record<WishStyle, string> = {
  warm: "Warm",
  cheerful: "Cheerful",
  family: "Clients",
  playful: "Playful",
};

const field = "w-full bg-transparent text-[1.2rem] font-medium leading-tight text-starlight placeholder:text-ink-faint focus:outline-none";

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
 * The business studio (/business), and the team's version of it (/team).
 *
 * Step 1 is the lead gate: a business leaves its name, email and phone, and only then
 * does the studio open (the Worker checks the lead's token again when the greeting is
 * made, so the gate can't be skipped). The lead is kept for the tab's session, so one
 * business can make as many greetings as it likes. The studio: the logo, the name and
 * email shown on the film, who it is for, the wish, and the sign-off.
 *
 * On /team, a team key (the TEAM_KEY secret) opens the page; the team makes greetings
 * on a business's behalf (email and phone optional) and lists and exports the leads.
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
  const unlocked = Boolean(lead);
  /** What "Create branded greeting" is doing: saving the details, uploading the logo, making the greeting. */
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
  const gateNameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const displayRef = useRef<HTMLInputElement>(null);
  const wishRef = useRef<HTMLTextAreaElement>(null);
  const repeatRef = useRef(Boolean((history.state as { another?: boolean } | null)?.another));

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

  // Arriving with "Make one for someone else": straight to who it's for.
  useEffect(() => {
    if (unlocked && repeatRef.current) nameRef.current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
  }, [draft.message]);

  // a picked logo's preview URL is ours to let go of
  useEffect(() => () => {
    if (logoPreview) URL.revokeObjectURL(logoPreview);
  }, [logoPreview]);

  const displayName = cleanText(draft.displayName, BUSINESS_LIMITS.displayNameMax);
  const logoUrl = logoPreview ?? draft.logoUrl;
  const sceneData = useMemo(
    () => ({
      recipientName: cleanText(draft.name, LIMITS.nameMax),
      message: draft.message,
      senderName: draft.sender,
      seed: draft.seed,
      look: filmStyleLook(draft.filmStyle),
      ...(displayName ? { branding: { businessName: displayName, businessEmail: draft.showEmail ? draft.email : undefined, ...(logoUrl ? { logoUrl } : {}) } } : {}),
    }),
    [draft.name, draft.message, draft.seed, draft.sender, draft.showEmail, draft.email, draft.filmStyle, displayName, logoUrl],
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

  // The page behind the picker takes on the world of the style being shown (midnight/ambience.ts).
  const skyData = useMemo(() => ({ recipientName: "", message: "", seed: draft.seed, look: nightLook(draft.filmStyle) }), [draft.seed, draft.filmStyle]);

  const update = (patch: Partial<BusinessDraft>) => setDraft((d) => ({ ...d, ...patch }));

  // ——— The film style ———
  const styleIndex = Math.max(0, FILM_STYLES.findIndex((s) => s.id === draft.filmStyle));
  const filmStyle = FILM_STYLES[styleIndex];
  const stepStyle = (step: number) => update({ filmStyle: FILM_STYLES[(styleIndex + step + FILM_STYLES.length) % FILM_STYLES.length].id });

  // ——— Step 1: the business's details ———
  // Nothing waits on them: the logo and everything else can be filled in first. They are
  // checked and saved when the greeting is made (the Worker still requires the lead).

  /** The gate's name and email flow into "On the greeting" until those are changed there. */
  const setGateField = (key: LeadField, value: string) => {
    const before = gate[key];
    setGate((g) => ({ ...g, [key]: value }));
    setGateErrors((e) => ({ ...e, [key]: undefined }));
    if (key === "businessName")
      setDraft((d) => {
        if (d.displayName && d.displayName !== cleanText(before, BUSINESS_LIMITS.displayNameMax)) return d;
        const displayName = cleanText(value, BUSINESS_LIMITS.displayNameMax);
        return { ...d, displayName, ...(d.senderTouched ? {} : { sender: cleanText(displayName, LIMITS.senderMax) }) };
      });
    if (key === "email") setDraft((d) => (d.email && d.email !== before.trim() ? d : { ...d, email: value.trim() }));
  };

  /** The lead for this session: the one already saved, or a new one from step 1. Null if step 1 needs fixing. */
  const ensureLead = async (): Promise<Lead | null> => {
    if (lead) return lead;
    const result = validateLeadInput({ ...gate, ...(refId ? { sourceGreetingId: refId } : {}) }, { team });
    if (!result.ok) {
      setGateErrors({ [result.field]: result.error });
      ({ businessName: gateNameRef, email: emailRef, phone: phoneRef })[result.field].current?.focus();
      return null;
    }
    setGateErrors({});
    setStage("lead");
    try {
      const created = await createLead(result.value, team ? teamKey : undefined);
      saveLead(team, created);
      setLead(created);
      if (!team) track("business_lead");
      return created;
    } catch (err) {
      if (err instanceof ApiError && err.field && ["businessName", "email", "phone"].includes(err.field)) {
        setGateErrors({ [err.field as LeadField]: err.message });
        ({ businessName: gateNameRef, email: emailRef, phone: phoneRef })[err.field as LeadField].current?.focus();
        return null;
      }
      throw err;
    }
  };

  /** Forget the saved lead, keeping what is typed: step 1 shows its fields again. */
  const dropLead = () => {
    saveLead(team, null);
    setLead(null);
  };

  const startOver = () => {
    dropLead();
    setGate({ businessName: "", email: "", phone: "" });
    setDraft(blankBusinessDraft());
    setLogoPreview(null);
    setPendingLogo(null);
    requestAnimationFrame(() => gateNameRef.current?.focus());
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
    const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = WISH_STYLES[(WISH_STYLES.indexOf(style) + step + WISH_STYLES.length) % WISH_STYLES.length];
    chooseStyle(next);
    requestAnimationFrame(() => document.getElementById(`bstyle-${next}`)?.focus());
  };
  const anotherWish = () => {
    const wishes = BUSINESS_WISHES[draft.style];
    const next = (wishIndex + 1) % wishes.length;
    setWishIndex(next);
    update({ message: wishes[next], edited: false });
  };

  // ——— Make it: save the details, upload the logo, make the greeting ———

  const generate = async () => {
    // Step 1 first, so its errors show before anything else.
    if (!lead) {
      const check = validateLeadInput(gate, { team });
      if (!check.ok) {
        setGateErrors({ [check.field]: check.error });
        ({ businessName: gateNameRef, email: emailRef, phone: phoneRef })[check.field].current?.focus();
        return;
      }
    }
    const name = cleanText(draft.name, LIMITS.nameMax);
    if (!displayName) {
      setDisplayError("Add the name to show on the greeting.");
      displayRef.current?.focus();
      return;
    }
    if (!name) {
      setNameError("Add who it's for, or pick one of the groups below.");
      nameRef.current?.focus();
      return;
    }
    const message = cleanText(draft.message, LIMITS.messageMax) || BUSINESS_WISHES[draft.style][0];
    const senderName = cleanText(draft.sender, LIMITS.senderMax);
    const email = draft.email.trim();
    setSaveError("");
    try {
      const theLead = await ensureLead();
      if (!theLead) {
        setStage("idle");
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
        recipientName: name,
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
      navigate(greetingPath(greeting.id, greeting.branding?.businessName), { greeting, fresh: true, skippable: repeatRef.current });
    } catch (err) {
      setStage("idle");
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        // The saved details are gone (another tab started over): step 1 shows again, filled in.
        dropLead();
        setSaveError("Check your business details above, then try again.");
        return;
      }
      if (err instanceof ApiError && /logo/i.test(err.message)) {
        removeLogo();
        setLogoError(err.message);
      }
      setSaveError(err instanceof Error ? err.message : "We couldn't make the greeting. Please try again.");
    }
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (stage === "idle") void generate();
  };

  if (team && !teamKey) return <TeamKeyGate onKey={setTeamKey} />;

  const msgLeft = LIMITS.messageMax - draft.message.length;
  const showEmailOn = draft.showEmail && Boolean(draft.email.trim());

  return (
    <div className="relative min-h-dvh overflow-x-clip bg-night-950">
      {/* The night behind the page, dressed for the film style being shown. The films play in the picker's own frame. */}
      <SceneCanvas mode="stage" film={midnightFilm} data={skyData} stageRef={stageRef} />

      <main className="relative mx-auto flex w-full max-w-[30rem] flex-col px-6 pb-36 pt-[max(1.5rem,env(safe-area-inset-top))] md:max-w-[34rem] md:pb-16">
        <header className="rise-in">
          <p className="text-[0.82rem] font-semibold uppercase tracking-[0.16em] text-ink-faint">{team ? "Team · on a business's behalf" : "For businesses · free"}</p>
          <h1 className="mt-2 font-display text-[2.5rem] font-semibold leading-[1] tracking-[-0.02em] text-starlight text-balance sm:text-[3rem]">
            {team ? "A business's New Year film" : "Your New Year film, with your logo"}
          </h1>
          <p className="mt-3 max-w-[36ch] text-[1.04rem] leading-snug text-ink-dim text-pretty">
            Send your customers a New Year wish with your name and logo. Every style turns 2026 into 2027, then shows your logo.
          </p>
        </header>

        {/* The film style comes first: ten ways for 2026 to turn into 2027 before the logo; Previous and Next play each one. */}
        <section aria-labelledby="step-film" className="rise-in mb-10 mt-6 [animation-delay:60ms]">
          <h2 id="step-film" className="sr-only">
            Film style
          </h2>
          <div ref={stageRef} className="flex items-center justify-center gap-3">
            <StyleArrow dir={-1} label={`Previous style: ${FILM_STYLES[(styleIndex + FILM_STYLES.length - 1) % FILM_STYLES.length].name}`} onClick={() => stepStyle(-1)} />
            <div className="relative aspect-[9/16] w-[min(13.5rem,calc(100vw-10.75rem))] shrink-0 overflow-hidden rounded-[1rem] bg-night-950 [box-shadow:0_22px_44px_-20px_rgba(3,5,16,0.9)] sm:w-[15rem]">
              <FilmPreview
                data={previewData}
                playKey={styleIndex}
                label={`The ${filmStyle.name} film: ${filmStyleLine(filmStyle.id, previewData.branding.businessName)}`}
              />
              <span aria-hidden="true" className="star-ring pointer-events-none absolute inset-0 rounded-[1rem]" />
            </div>
            <StyleArrow dir={1} label={`Next style: ${FILM_STYLES[(styleIndex + 1) % FILM_STYLES.length].name}`} onClick={() => stepStyle(1)} />
          </div>
          <div aria-live="polite" className="mt-4 flex flex-col items-center text-center">
            <p className="text-[0.85rem] tabular-nums text-ink-faint">
              {styleIndex + 1} of {FILM_STYLES.length}
            </p>
            <p className="mt-1 font-display text-[1.6rem] font-semibold leading-tight text-starlight">{filmStyle.name}</p>
            <p className="mt-1 max-w-[34ch] text-[0.95rem] leading-snug text-ink-dim text-pretty">{filmStyle.line}</p>
          </div>
        </section>

        <form onSubmit={submit} noValidate className="flex flex-col gap-9">
          {/* Step 1: the gate */}
          <section aria-labelledby="step-business" className="rise-in [animation-delay:120ms]">
            <div className="flex items-center gap-3">
              <StepNumber n={1} active={!unlocked} />
              <h2 id="step-business" className="text-[1.08rem] font-semibold text-ink">
                Tell us about your business
              </h2>
            </div>
            {unlocked && lead ? (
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
                  inputRef={gateNameRef}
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
                  inputRef={emailRef}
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
                  inputRef={phoneRef}
                  value={gate.phone}
                  max={BUSINESS_LIMITS.phoneMax}
                  error={gateErrors.phone}
                  autoComplete="tel"
                  placeholder="+91 98765 43210"
                  required={!team}
                  enterKeyHint="go"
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

          {/* The studio: closed until the gate is passed */}
          <div className="flex flex-col gap-9">
            <section aria-labelledby="step-logo">
              <div className="flex items-center gap-3">
                <StepNumber n={2} active={!logoUrl} />
                <h2 id="step-logo" className="text-[1.08rem] font-semibold text-ink">
                  Your logo <span className="font-normal text-ink-faint">(optional)</span>
                </h2>
              </div>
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

            <section aria-labelledby="step-brand">
              <div className="flex items-center gap-3">
                <StepNumber n={3} active={false} />
                <h2 id="step-brand" className="text-[1.08rem] font-semibold text-ink">
                  On the greeting
                </h2>
              </div>
              <label htmlFor="display-name" className="mt-3 block text-[0.9rem] text-ink-dim">
                Business name
              </label>
              <div className={`star-edge mt-1 pb-2 ${displayError ? "is-invalid" : ""}`}>
                <input
                  id="display-name"
                  ref={displayRef}
                  value={draft.displayName}
                  maxLength={BUSINESS_LIMITS.displayNameMax}
                  autoComplete="organization"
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

            <section aria-labelledby="step-for">
              <div className="flex items-center gap-3">
                <StepNumber n={4} active={false} />
                <label id="step-for" htmlFor="recipient" className="text-[1.08rem] font-semibold text-ink">
                  Who it's for
                </label>
              </div>
              <div className={`star-edge mt-2 pb-2 ${nameError ? "is-invalid" : ""}`}>
                <input
                  id="recipient"
                  ref={nameRef}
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

            <section aria-labelledby="step-wish">
              <div className="flex items-center gap-3">
                <StepNumber n={5} active={false} />
                <label id="step-wish" htmlFor="wish" className="text-[1.08rem] font-semibold text-ink">
                  Your wish
                </label>
              </div>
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

            <section aria-labelledby="step-from">
              <div className="flex items-center gap-3">
                <StepNumber n={6} active={false} />
                <label id="step-from" htmlFor="sender" className="text-[1.08rem] font-semibold text-ink">
                  From
                </label>
              </div>
              <div className="star-edge mt-2 pb-2">
                <input
                  id="sender"
                  value={draft.sender}
                  maxLength={LIMITS.senderMax}
                  autoCapitalize="words"
                  placeholder={displayName || "Your business"}
                  onChange={(e) => update({ sender: e.target.value, senderTouched: true })}
                  className={field}
                />
              </div>
              <p className="mt-2 text-[0.9rem] text-ink-dim">
                {(() => {
                  const from = cleanText(draft.sender, LIMITS.senderMax);
                  // The film signs off with the business's name; a "From" that only repeats it isn't drawn twice.
                  return !from || from.toLowerCase() === displayName.trim().toLowerCase()
                    ? "The greeting ends “Warm New Year wishes from” your business. Add a person or team here to sign the wish too."
                    : `Signed under the wish: “With love, ${from}”.`;
                })()}
              </p>
            </section>
          </div>

          <div className="pointer-events-none fixed inset-x-0 bottom-0 z-10 bg-[linear-gradient(to_top,rgba(8,12,28,0.97)_42%,rgba(8,12,28,0))] px-6 pt-12 pb-[max(1rem,env(safe-area-inset-bottom))] md:pointer-events-auto md:static md:bg-none md:p-0 [&_button]:pointer-events-auto [&_p]:pointer-events-auto">
            <div className="rise-in mx-auto flex w-full max-w-[30rem] flex-col gap-2 [animation-delay:360ms] md:max-w-none">
              {saveError && (
                <p role="alert" className="text-center text-[0.92rem] text-alert">
                  {saveError}
                </p>
              )}
              <Button type="submit" variant="flame" className="w-full" disabled={stage !== "idle" || logoBusy} aria-busy={stage !== "idle"}>
                {stage === "lead"
                  ? "Saving your details…"
                  : stage === "logo"
                    ? "Uploading your logo…"
                    : stage === "greeting"
                      ? "Striking midnight…"
                      : logoBusy
                        ? "Preparing your logo…"
                        : saveError
                          ? "Try again"
                          : "Create branded greeting"}
              </Button>
            </div>
          </div>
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
  inputRef: React.RefObject<HTMLInputElement | null>;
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
              <a href={`/g/${l.sourceGreetingId}`} target="_blank" rel="noopener" className="w-fit text-[0.85rem] text-ink-faint underline underline-offset-4 hover:text-ink">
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
