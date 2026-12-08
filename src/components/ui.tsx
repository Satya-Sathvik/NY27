import type { ButtonHTMLAttributes, ReactNode } from "react";
import { MARK_PATH } from "../greeting/brand.ts";

type Variant = "flame" | "ring" | "quiet";

// Springy: a press gives a little and comes back with a bounce.
const base =
  "inline-flex items-center justify-center gap-2 rounded-full font-ui font-semibold transition-[transform,background-color,box-shadow,color,opacity] duration-300 ease-[var(--ease-spring)] select-none disabled:cursor-not-allowed disabled:opacity-55 active:scale-[0.97] active:duration-100";

const variants: Record<Variant, string> = {
  // Champagne gold is reserved for the one active action on screen; a band of light crosses it now and then.
  flame:
    "glint min-h-14 px-7 text-[1.06rem] bg-gold text-night-950 shadow-[0_10px_30px_-10px_rgba(255,216,107,0.55),0_2px_6px_rgba(2,4,14,0.45)] hover:bg-[#ffe08a] hover:shadow-[0_14px_36px_-10px_rgba(255,216,107,0.7),0_2px_6px_rgba(2,4,14,0.45)] hover:scale-[1.015] disabled:hover:bg-gold disabled:hover:scale-100",
  ring: "min-h-12 px-5 text-[0.98rem] text-ink star-ring bg-night-900/40 hover:bg-night-700/70 hover:text-starlight hover:scale-[1.03] hover:shadow-[0_8px_22px_-12px_rgba(255,216,107,0.55)]",
  quiet: "min-h-11 px-3 text-[0.95rem] text-ink-dim hover:text-starlight underline-offset-4 hover:underline",
};

export function Button({
  variant = "ring",
  className = "",
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; children: ReactNode }) {
  return (
    <button type="button" className={`${base} ${variants[variant]} ${className}`} {...rest}>
      {children}
    </button>
  );
}

export function LinkButton({
  variant = "ring",
  className = "",
  children,
  ...rest
}: React.AnchorHTMLAttributes<HTMLAnchorElement> & { variant?: Variant; children: ReactNode }) {
  return (
    <a className={`${base} ${variants[variant]} ${className}`} {...rest}>
      {children}
    </a>
  );
}

/** The official Interioring mark, unaltered, in the current text colour. */
export function InterioringMark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 150 133" className={className} aria-hidden="true" focusable="false">
      <path d={MARK_PATH} fill="currentColor" />
    </svg>
  );
}

export function MakerMark({ className = "" }: { className?: string }) {
  return (
    <a
      href="https://www.interioring.com"
      target="_blank"
      rel="noopener"
      className={`inline-flex items-center gap-1.5 text-[0.82rem] text-ink-faint hover:text-ink transition-colors ${className}`}
    >
      <InterioringMark className="h-[1.05rem] w-auto" />
      <span>
        Made with love by <span className="font-[760] tracking-tight [font-stretch:112%]">Interioring</span>
      </span>
    </a>
  );
}

/** Step numeral in a fine ring; the step being worked on is lit champagne. */
export function StepNumber({ n, active = false }: { n: number; active?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-grid size-7 shrink-0 place-items-center rounded-full font-display text-[0.95rem] font-semibold leading-none ${
        active
          ? "text-gold [box-shadow:inset_0_0_0_1.5px_var(--color-gold),0_0_14px_-2px_color-mix(in_srgb,var(--color-gold)_45%,transparent)] transition-shadow duration-500"
          : "text-ink-dim star-ring transition-shadow duration-500"
      }`}
    >
      {n}
    </span>
  );
}
