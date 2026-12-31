/** Seconds of the song at which a part of it begins. */
export const SONG = {
  /** জন্ম আমার ধন্য হলো: only for the death of Raju; from there it runs on to the end. */
  born: 0.38,
  /** Only instruments, before the first verse. */
  rest: 16.2,
  /** The lines about a death for this land. */
  heart: 52.5,
};
/** So long the words জন্ম আমার ধন্য হলো take. */
export const BORN_LONG = 6.9;
/** Just before জন্ম আমার ধন্য হলো comes once more it goes back to the instruments. */
const LOOP = { from: 17.98, to: 78.06 };
const STEMS = ["voice", "music"] as const;

/** How loud the singer and the instruments are, 0 to 1. */
export type Mix = Record<(typeof STEMS)[number], number>;

/** One stretch of the song: the singer and the instruments, and how strongly each is heard. */
type Take = { source: AudioBufferSourceNode; fade: GainNode }[];

/**
 * The song of the last film. The singer and the instruments are two files that run exactly
 * together: while somebody speaks only the instruments stay, very softly.
 * The film can jump to any line, so that a line fits to its picture.
 */
export class Song {
  private readonly ctx: AudioContext;
  private readonly base: string;
  private readonly volume: () => number;
  private readonly strips: GainNode[];
  private buffers: AudioBuffer[] | null = null;
  private loading: Promise<void> | null = null;
  private take: Take = [];
  /** It should play already, but the files are not there yet. */
  private late: { at: number; since: number } | null = null;
  private held = false;
  private mixed: Mix = { voice: 0, music: 0 };

  constructor(ctx: AudioContext, base: string, volume: () => number) {
    this.ctx = ctx;
    this.base = base;
    this.volume = volume;
    this.strips = STEMS.map(() => {
      const gain = ctx.createGain();
      gain.gain.value = 0;
      gain.connect(ctx.destination);
      return gain;
    });
  }

  /** It runs, or will as soon as it is loaded. */
  get plays(): boolean {
    return this.take.length > 0 || this.late !== null;
  }

  load(): Promise<void> {
    this.loading ??= Promise.all(
      STEMS.map(async (stem) => {
        const answer = await fetch(`${this.base}audio/song/${stem}.mp3`);
        if (!answer.ok) throw new Error(`${stem}: ${answer.status}`);
        return this.ctx.decodeAudioData(await answer.arrayBuffer());
      }),
    ).then(
      (buffers) => {
        this.buffers = buffers;
        const { late } = this;
        if (late) this.jump(late.at + Math.max(0, this.ctx.currentTime - late.since));
      },
      () => {
        this.loading = null; // the film goes on without its song
      },
    );
    return this.loading;
  }

  /**
   * It goes on at this second. fade: so long the old and the new part are heard together;
   * silent: so long nothing is heard before the new part, e.g. after a shot.
   */
  jump(at: number, fade = 0.7, silent = 0): void {
    const { ctx, buffers, strips } = this;
    this.leave(silent > 0 ? 0.1 : fade);
    const begins = ctx.currentTime + silent;
    if (!buffers) {
      this.late = { at, since: begins };
      void this.load();
      return;
    }
    this.late = null;
    this.take = buffers.map((buffer, i) => {
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.loopStart = LOOP.from;
      source.loopEnd = LOOP.to;
      source.playbackRate.value = this.held ? 0 : 1;
      const own = ctx.createGain();
      own.gain.setValueAtTime(0, begins);
      own.gain.linearRampToValueAtTime(1, begins + (silent > 0 ? 0.04 : fade));
      source.connect(own).connect(strips[i]);
      source.start(begins, at % LOOP.to);
      return { source, fade: own };
    });
  }

  private leave(fade: number): void {
    const now = this.ctx.currentTime;
    for (const { source, fade: own } of this.take) {
      own.gain.cancelScheduledValues(now);
      own.gain.setTargetAtTime(0, now, fade / 3);
      source.stop(now + fade * 2);
    }
    this.take = [];
  }

  /** Call it with every picture; quick = seconds until it is there. */
  mix(mix: Mix, quick = 0.3): void {
    this.mixed = mix;
    const loud = this.held ? 0 : this.volume();
    STEMS.forEach((stem, i) => {
      this.strips[i].gain.setTargetAtTime(mix[stem] * loud, this.ctx.currentTime, quick / 2);
    });
  }

  /** The game is paused: the song waits at its place. */
  hold(on: boolean): void {
    if (this.held === on) return;
    this.held = on;
    for (const { source } of this.take) source.playbackRate.value = on ? 0 : 1;
    this.mix(this.mixed, 0.05);
  }

  stop(fade = 0.8): void {
    this.late = null;
    this.held = false;
    this.leave(fade);
  }
}
