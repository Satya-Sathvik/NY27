/** Every score is rendered at this rate, so the exporter can mux any of them as AAC. */
export const MUSIC_SAMPLE_RATE = 48000;

/** Plays a film's score on screen, in step with the animation clock. */
export class MusicPlayer {
  private ctx: AudioContext | null = null;
  private source: AudioBufferSourceNode | null = null;

  /** `render` composes the score to play: the film's own `renderMusic`. */
  constructor(private readonly render: () => Promise<AudioBuffer>) {}

  /** Call inside the tap handler, before any await: Safari only unlocks audio there. */
  unlock() {
    if (!this.ctx) this.ctx = new AudioContext();
    if (this.ctx.state === "suspended") void this.ctx.resume();
  }

  async play(offset: number) {
    this.unlock();
    const buffer = await this.render();
    if (!this.ctx) return;
    this.stop();
    if (offset >= buffer.duration) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(this.ctx.destination);
    src.start(0, Math.max(0, offset));
    this.source = src;
  }

  stop() {
    try {
      this.source?.stop();
    } catch {
      // already stopped
    }
    this.source = null;
  }

  close() {
    this.stop();
    void this.ctx?.close();
    this.ctx = null;
  }
}
