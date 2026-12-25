import { SettingsManager, type Settings } from "../game/SettingsManager";

export type Channel = "music" | "voice" | "effects";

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
  private readonly effects = new Map<string, HTMLAudioElement>();
  /** Everything that plays in a loop around the hero, by its path. */
  private readonly loops = new Map<string, HTMLAudioElement>();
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

  /** Plays a short sound file from public/audio/sfx/ (punch, kick...) at the Effects volume. */
  playEffect(file: string, volume = 1): void {
    const vol = this.volume("effects") * volume;
    if (vol <= 0) return;
    let base = this.effects.get(file);
    if (!base) {
      base = new Audio(`${this.base}audio/sfx/${file}`);
      this.effects.set(file, base);
    }
    // A copy, so the same sound can overlap itself (fast punches).
    const audio = base.cloneNode() as HTMLAudioElement;
    audio.volume = Math.min(1, vol);
    audio.play().catch(() => {});
  }

  /** Short UI sound made in code (no file needed). */
  click(kind: "hover" | "select" = "select"): void {
    const vol = this.volume("effects");
    if (vol <= 0) return;
    this.ctx ??= new AudioContext();
    const ctx = this.ctx;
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
