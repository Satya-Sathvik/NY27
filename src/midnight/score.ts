/**
 * The Midnight film's score: original, synthesised in the browser, so there is
 * nothing to license and nothing to download. It is keyed to the film's own
 * timeline (`timeline.ts`):
 *
 * - a warm suspended pad and a music-box line while the dial draws itself;
 * - a clock tick as the hour bead passes each hour, and a breath rising to midnight;
 * - the midnight bell, and the pad opening into D major;
 * - a soft thump and a crackle for every firework the film draws (a business's film has
 *   none, except the Firework Crown's after its crown is set);
 * - a bright celesta tune over D, Bm, G, A, a harp's sweep as the name blooms;
 * - a closing chord of bells.
 *
 * Rendered offline and seeded, so the page and the exported MP4 carry the same sound.
 */
import { mulberry32 } from "../greeting/random.ts";
import { MUSIC_SAMPLE_RATE } from "../audio/player.ts";
import { DURATION, MIDNIGHT, PHYSICS, T, filmBursts, hourTimes } from "./timeline.ts";

const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);
// D major, as MIDI note numbers.
const D3 = 50,
  Fs3 = 54,
  A3 = 57,
  B3 = 59,
  D4 = 62,
  E4 = 64,
  Fs4 = 66,
  G4 = 67,
  A4 = 69,
  B4 = 71,
  Cs5 = 73,
  D5 = 74,
  E5 = 76,
  Fs5 = 78,
  G5 = 79,
  A5 = 81,
  B5 = 83,
  Cs6 = 85,
  D6 = 86,
  E6 = 88;

type Ctx = OfflineAudioContext;

/** A warm pad: three detuned saws per note through a slowly opening low-pass. */
function pad(ctx: Ctx, out: AudioNode, t: number, dur: number, notes: number[], gain: number, bright: [number, number]) {
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0, t);
  amp.gain.linearRampToValueAtTime(gain, t + Math.min(0.8, dur * 0.4));
  amp.gain.setValueAtTime(gain, t + dur - 0.2);
  amp.gain.linearRampToValueAtTime(0, t + dur + 0.6);
  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.Q.value = 0.6;
  lp.frequency.setValueAtTime(bright[0], t);
  lp.frequency.linearRampToValueAtTime(bright[1], t + dur);
  lp.connect(amp).connect(out);
  for (const n of notes) {
    for (const cents of [-7, 0, 6]) {
      const o = ctx.createOscillator();
      o.type = "sawtooth";
      o.frequency.value = hz(n);
      o.detune.value = cents;
      const g = ctx.createGain();
      g.gain.value = 0.18 / notes.length;
      o.connect(g).connect(lp);
      o.start(t);
      o.stop(t + dur + 0.7);
    }
  }
}

/** A struck bell: FM, its brightness falling away with its loudness. */
function bell(ctx: Ctx, out: AudioNode, t: number, f: number, gain: number, decay: number, ratio = 1.414) {
  const carrier = ctx.createOscillator();
  const mod = ctx.createOscillator();
  const modGain = ctx.createGain();
  const amp = ctx.createGain();
  carrier.frequency.value = f;
  mod.frequency.value = f * ratio;
  modGain.gain.setValueAtTime(f * 2.2, t);
  modGain.gain.exponentialRampToValueAtTime(f * 0.04, t + decay);
  mod.connect(modGain).connect(carrier.frequency);
  amp.gain.setValueAtTime(0, t);
  amp.gain.linearRampToValueAtTime(gain, t + 0.004);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + decay);
  carrier.connect(amp).connect(out);
  carrier.start(t);
  mod.start(t);
  carrier.stop(t + decay + 0.05);
  mod.stop(t + decay + 0.05);
}

/** Celesta / music box: a pure tone with a glassy fourth harmonic and a quick fall. */
function celesta(ctx: Ctx, out: AudioNode, t: number, f: number, gain: number, decay = 1.3) {
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0, t);
  amp.gain.linearRampToValueAtTime(gain, t + 0.003);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + decay);
  amp.connect(out);
  for (const [h, g] of [
    [1, 1],
    [4, 0.22],
    [2.01, 0.12],
  ]) {
    const o = ctx.createOscillator();
    o.type = "sine";
    o.frequency.value = f * h;
    const hg = ctx.createGain();
    hg.gain.value = g;
    o.connect(hg).connect(amp);
    o.start(t);
    o.stop(t + decay + 0.05);
  }
}

/** A clock's tick: a click of filtered noise over a tiny high ping. */
function tick(ctx: Ctx, out: AudioNode, noise: AudioBuffer, t: number, gain: number) {
  const src = ctx.createBufferSource();
  src.buffer = noise;
  const bp = ctx.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = 3200;
  bp.Q.value = 3;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
  src.connect(bp).connect(g).connect(out);
  src.start(t, (t * 0.31) % 2);
  src.stop(t + 0.06);
  celesta(ctx, out, t, 2349, gain * 0.25, 0.12);
}

/** A firework, far off: a soft thump, a breath of noise, then the crackle as it falls. */
function firework(ctx: Ctx, out: AudioNode, noise: AudioBuffer, t: number, life: number, gain: number, crackle: number, seed: number) {
  const o = ctx.createOscillator();
  o.type = "sine";
  o.frequency.setValueAtTime(95, t);
  o.frequency.exponentialRampToValueAtTime(38, t + 0.28);
  const og = ctx.createGain();
  og.gain.setValueAtTime(0, t);
  og.gain.linearRampToValueAtTime(gain, t + 0.01);
  og.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
  o.connect(og).connect(out);
  o.start(t);
  o.stop(t + 0.45);

  const n = ctx.createBufferSource();
  n.buffer = noise;
  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.setValueAtTime(2600, t);
  lp.frequency.exponentialRampToValueAtTime(300, t + 0.5);
  const ng = ctx.createGain();
  ng.gain.setValueAtTime(gain * 0.5, t);
  ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
  n.connect(lp).connect(ng).connect(out);
  n.start(t, (seed % 97) / 50);
  n.stop(t + 0.6);

  const rand = mulberry32(seed);
  for (let c = t + life * 0.35; c < t + life; c += 0.018 + rand() * 0.05) {
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 3800 + rand() * 3200;
    const g = ctx.createGain();
    const a = crackle * (0.4 + rand() * 0.6) * (1 - (c - t) / life);
    g.gain.setValueAtTime(a, c);
    g.gain.exponentialRampToValueAtTime(0.0001, c + 0.015 + rand() * 0.03);
    src.connect(hp).connect(g).connect(out);
    src.start(c, rand() * 2);
    src.stop(c + 0.06);
  }
}

function makeNoise(ctx: Ctx, seconds: number, seed: number): AudioBuffer {
  const buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * seconds), ctx.sampleRate);
  const d = buf.getChannelData(0);
  const rand = mulberry32(seed);
  for (let i = 0; i < d.length; i++) d[i] = rand() * 2 - 1;
  return buf;
}

function makeImpulse(ctx: Ctx, seconds: number): AudioBuffer {
  const len = Math.ceil(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  const rand = mulberry32(2027);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (rand() * 2 - 1) * Math.pow(1 - i / len, 2.6);
  }
  return buf;
}

const cached = new Map<string, Promise<AudioBuffer>>();

/**
 * The score, composed once per kind of film. `fireworksFrom` is when the film's fireworks
 * start, or null for none (fireworksFrom in styles.ts): a burst's thump plays only where one
 * is drawn.
 */
export function renderMidnightMusic(fireworksFrom: number | null = 0): Promise<AudioBuffer> {
  const key = String(fireworksFrom);
  const known = cached.get(key);
  if (known) return known;
  const job = (async () => {
    const sr = MUSIC_SAMPLE_RATE;
    const ctx = new OfflineAudioContext(2, Math.ceil(DURATION * sr), sr);
    const master = ctx.createGain();
    master.gain.setValueAtTime(0, 0);
    master.gain.linearRampToValueAtTime(1.7, 0.5);
    master.gain.setValueAtTime(1.7, DURATION - 1.3);
    master.gain.linearRampToValueAtTime(0, DURATION);
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.ratio.value = 3;
    master.connect(comp).connect(ctx.destination);

    // night air: a long, soft room
    const reverb = ctx.createConvolver();
    reverb.buffer = makeImpulse(ctx, 3.2);
    const wet = ctx.createGain();
    wet.gain.value = 0.34;
    reverb.connect(wet).connect(master);
    const bus = ctx.createGain();
    bus.connect(master);
    bus.connect(reverb);
    const noise = makeNoise(ctx, 3, 27);

    // The pad: suspended until midnight, then D, Bm, G, A and home to D.
    pad(ctx, bus, 0.1, MIDNIGHT - 0.1, [D3, A3, E4], 0.16, [500, 1400]);
    const chords: Array<[number, number, number[]]> = [
      [MIDNIGHT, 1.4, [D3, Fs3, A3, D4, Fs4]],
      [7.0, 1.4, [B3 - 12, Fs3, B3, D4, Fs4]],
      [8.4, 1.4, [G4 - 24, D4 - 12, G4 - 12, B3, D4]],
      [9.8, 1.4, [A3 - 12, E4 - 12, A3, Cs5 - 12, E4]],
      [11.2, DURATION - 11.2, [D3, A3, D4, Fs4, A4]],
    ];
    for (const [t, d, notes] of chords) pad(ctx, bus, t, d, notes, 0.13, [1400, 3200]);

    // The music box, a note as each circle of the rosette is drawn.
    const box = [D5, Fs5, A5, B5, A5, Fs5, E5, Fs5, A5, D6, B5, A5];
    box.forEach((n, k) => celesta(ctx, bus, T.rosette[0] + 0.25 + k * 0.13 * 1.6, hz(n), 0.05, 1.1));

    // The clock: a tick at every hour the bead passes, and a breath rising to midnight.
    hourTimes()
      .slice(0, 11)
      .forEach((t, i) => tick(ctx, bus, noise, t, 0.05 + i * 0.006));
    {
      const src = ctx.createBufferSource();
      src.buffer = noise;
      src.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.Q.value = 2;
      bp.frequency.setValueAtTime(400, 4.2);
      bp.frequency.exponentialRampToValueAtTime(5200, MIDNIGHT);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, 4.2);
      g.gain.linearRampToValueAtTime(0.06, MIDNIGHT - 0.05);
      g.gain.linearRampToValueAtTime(0, MIDNIGHT + 0.05);
      src.connect(bp).connect(g).connect(bus);
      src.start(4.2);
      src.stop(MIDNIGHT + 0.1);
    }

    // Midnight: the bell, low and long, with its octave.
    bell(ctx, bus, MIDNIGHT, hz(D4), 0.2, 4.2);
    bell(ctx, bus, MIDNIGHT + 0.01, hz(D5), 0.09, 3.2);
    bell(ctx, bus, MIDNIGHT + 0.02, hz(A4), 0.05, 2.6);

    // The fireworks, each where it bursts.
    filmBursts(1).forEach((b, i) => {
      if (fireworksFrom === null || b.at < fireworksFrom) return;
      const life = PHYSICS[b.kind].life;
      const near = b.radius / 380;
      firework(ctx, bus, noise, b.at, life, 0.16 * near + 0.05, b.kind === "crackle" ? 0.05 : 0.025, 900 + i * 37);
    });

    // The tune, over the chords.
    const tune: Array<[number, number, number]> = [
      [6.0, A5, 0.35],
      [6.35, Fs5, 0.35],
      [6.7, D6, 0.5],
      [7.2, B5, 0.35],
      [7.55, A5, 0.35],
      [7.9, Fs5, 0.5],
      [8.6, G5, 0.35],
      [8.95, B5, 0.35],
      [9.3, D6, 0.5],
      [9.95, E6, 0.35],
      [10.3, Cs6, 0.35],
      [10.65, A5, 0.5],
      [11.05, E5, 0.4],
    ];
    for (const [t, n] of tune) celesta(ctx, bus, t, hz(n), 0.075, 1.6);

    // The name blooms: a harp's sweep up through D major.
    [D4, Fs4, A4, D5, Fs5, A5, D6].forEach((n, i) => celesta(ctx, bus, T.name[0] + i * 0.06, hz(n), 0.045, 1.8));

    // The sign-off: a chord of bells.
    [D4, A4, D5, Fs5, E6].forEach((n, i) => bell(ctx, bus, T.closing[0] + i * 0.05, hz(n), 0.055, 2.8, 2.0));
    [G4, B4].forEach((n, i) => celesta(ctx, bus, T.closing[0] + 0.6 + i * 0.2, hz(n + 12), 0.03, 1.4));

    return ctx.startRendering();
  })();
  cached.set(key, job);
  job.catch(() => cached.delete(key));
  return job;
}
