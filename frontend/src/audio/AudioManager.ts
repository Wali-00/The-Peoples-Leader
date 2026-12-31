import { SettingsManager, type Settings } from "../game/SettingsManager";
import { Song } from "./Song";

export type Channel = "music" | "voice" | "effects";

/** Heard all the time while one plays: they have to be there before the first of them is needed. */
const OFTEN = ["step", "wade", "punch", "kick", "block", "fall", "stroke", "splash"];
/** A sound that comes later than this (seconds) does not fit to the picture any more. */
const TOO_LATE = 0.12;
/** What is quieter than this at the beginning of a file is left out. */
const SILENT = 0.01;

/** A short sound in memory, and the second at which it really begins. */
interface Effect {
  buffer: AudioBuffer;
  from: number;
}

/**
 * Plays all sound. Each channel (music, voice, effects) has its own volume,
 * and the master volume multiplies all of them.
 */
export class AudioManager {
  private static instance: AudioManager | null = null;
  static get(): AudioManager {
    if (!AudioManager.instance) AudioManager.instance = new AudioManager();
    return AudioManager.instance;
  }

  private music: HTMLAudioElement | null = null;
  private musicSrc = "";
  private voice: HTMLAudioElement | null = null;
  private ctx: AudioContext | null = null;
  private readonly effects = new Map<string, Effect | "loading">();
  /** Everything that plays in a loop around the hero, by its path. */
  private readonly loops = new Map<string, HTMLAudioElement>();
  /** Rain and wind, by the name of the file: how loud each is. */
  private readonly weather = new Map<string, GainNode>();
  private lastSong: Song | null = null;
  private settings: Settings;
  private readonly base = import.meta.env.BASE_URL;

  private constructor() {
    const manager = SettingsManager.get();
    this.settings = manager.value;
    manager.subscribe((s) => {
      this.settings = s;
      if (this.music) this.music.volume = this.volume("music");
      if (this.voice) this.voice.volume = this.volume("voice");
    });
    // the browser keeps every sound back until the player has pressed something
    for (const event of ["pointerdown", "keydown"])
      window.addEventListener(event, () => this.wake(), { capture: true, passive: true });
  }

  /** The browser may stop the sound by itself, e.g. while the laptop sleeps. */
  private wake(): AudioContext {
    this.ctx ??= new AudioContext({ latencyHint: "interactive" });
    if (this.ctx.state !== "running") this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  /** Loads the sounds of steps and fights, so that not even the first one comes late. */
  prepareEffects(names: string[] = OFTEN): void {
    for (const name of names) void this.loadEffect(`${name}.mp3`);
  }

  volume(channel: Channel): number {
    return Math.min(1, this.settings.master * this.settings[channel]);
  }

  /** Loops a music file. Calling again with the same file does nothing. */
  playMusic(file: string): void {
    if (this.musicSrc === file && this.music && !this.music.paused) return;
    this.stopMusic();
    const audio = new Audio(`${this.base}audio/music/${file}`);
    audio.loop = true;
    audio.volume = this.volume("music");
    this.music = audio;
    this.musicSrc = file;
    // Browsers block sound until the player clicks once; the loading screen asks for that click.
    audio.play().catch(() => {});
  }

  stopMusic(): void {
    this.music?.pause();
    this.music = null;
    this.musicSrc = "";
  }

  /** Someone speaks: a file from public/audio/voice/. Only one voice at a time. */
  playVoice(file: string): void {
    this.stopVoice();
    this.voice = new Audio(`${this.base}audio/voice/${file}`);
    this.voice.volume = this.volume("voice");
    this.voice.play().catch(() => {});
  }

  /** Holds the voice while the game is paused. */
  pauseVoice(paused: boolean): void {
    if (!this.voice || this.voice.ended) return;
    if (paused) this.voice.pause();
    else this.voice.play().catch(() => {});
  }

  stopVoice(): void {
    this.voice?.pause();
    this.voice = null;
  }

  /** The song of the last film. */
  get song(): Song {
    this.lastSong ??= new Song(this.wake(), this.base, () => this.volume("music"));
    return this.lastSong;
  }

  /** The song waits while the game is paused, if there is one. */
  holdSong(on: boolean): void {
    this.lastSong?.hold(on);
  }

  stopSong(): void {
    this.lastSong?.stop();
  }

  /** The sound of a place in public/audio/sfx/, in a loop; loud = 0 to 1, 0 stops it. */
  playNearby(file: string, loud: number): void {
    this.loop(`sfx/${file}`, this.volume("effects") * loud);
  }

  /** The background of a place in public/audio/music/; several of them can fade into each other. */
  playPlace(file: string, loud: number): void {
    this.loop(`music/${file}`, this.volume("music") * loud);
  }

  /** No sounds around the hero while the game is paused; the next call of playNearby brings them back. */
  hushPlaces(): void {
    for (const audio of this.loops.values()) audio.pause();
    for (const gain of this.weather.values()) gain.gain.value = 0;
  }

  /**
   * Rain and wind go on for a long time: they come out of the memory, so that one does not
   * hear where the file begins again. loud = 0 to 1; call it with every picture.
   */
  playWeather(file: string, loud: number): void {
    const known = this.weather.get(file);
    const vol = this.volume("effects") * loud;
    if (known) known.gain.setTargetAtTime(vol, known.context.currentTime, 0.25);
    if (known || vol <= 0) return;
    const effect = this.effects.get(file);
    if (!effect) void this.loadEffect(file);
    const ctx = this.wake();
    if (!effect || effect === "loading" || ctx.state !== "running") return;
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    source.buffer = effect.buffer;
    source.loop = true;
    gain.gain.value = 0;
    source.connect(gain).connect(ctx.destination);
    source.start();
    this.weather.set(file, gain);
  }

  private loop(path: string, volume: number): void {
    const vol = Math.min(1, volume);
    let audio = this.loops.get(path);
    if (!audio) {
      if (vol < 0.01) return;
      audio = new Audio(`${this.base}audio/${path}`);
      audio.loop = true;
      this.loops.set(path, audio);
    }
    audio.volume = vol;
    if (vol < 0.01) audio.pause();
    else if (audio.paused) audio.play().catch(() => {});
  }

  private async loadEffect(file: string): Promise<void> {
    if (this.effects.has(file)) return;
    this.effects.set(file, "loading");
    try {
      const answer = await fetch(`${this.base}audio/sfx/${file}`);
      if (!answer.ok) throw new Error(`${file}: ${answer.status}`);
      const buffer = await this.wake().decodeAudioData(await answer.arrayBuffer());
      const start = buffer.getChannelData(0).findIndex((v) => Math.abs(v) > SILENT);
      this.effects.set(file, { buffer, from: Math.max(0, start) / buffer.sampleRate });
    } catch {
      this.effects.delete(file); // the next time it is needed it is tried again
    }
  }

  /**
   * Plays a short sound file from public/audio/sfx/ (punch, kick...) at the Effects volume.
   * It comes out of the memory at once, however busy the picture keeps the computer.
   * vary = every time a little higher or lower, e.g. 0.06; two steps never sound the same.
   */
  playEffect(file: string, volume = 1, vary = 0): void {
    const vol = Math.min(1, this.volume("effects") * volume);
    if (vol <= 0) return;
    const effect = this.effects.get(file);
    if (!effect) {
      const asked = performance.now();
      void this.loadEffect(file).then(() => {
        const late = (performance.now() - asked) / 1000 > TOO_LATE;
        // a horn may come a moment later, a step may not
        if (this.effects.get(file) && !(late && vary > 0)) this.playEffect(file, volume, vary);
      });
      return;
    }
    const ctx = this.wake();
    // kept back by the browser it would be heard later, all at once
    if (effect === "loading" || ctx.state !== "running") return;
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    source.buffer = effect.buffer;
    source.playbackRate.value = 1 + (Math.random() * 2 - 1) * vary;
    gain.gain.value = vol;
    source.connect(gain).connect(ctx.destination);
    source.start(0, effect.from);
  }

  /** Short UI sound made in code (no file needed). */
  click(kind: "hover" | "select" = "select"): void {
    const vol = this.volume("effects");
    if (vol <= 0) return;
    const ctx = this.wake();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.value = kind === "hover" ? 660 : 440;
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.15 * vol, ctx.currentTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(
      0.0001,
      ctx.currentTime + (kind === "hover" ? 0.06 : 0.15),
    );
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.2);
  }
}
