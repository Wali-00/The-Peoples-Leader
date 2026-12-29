import * as THREE from "three";
import { AudioManager } from "../../audio/AudioManager";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import type { FaceMask } from "../../world/props/FaceMask";
import type { Point } from "../../world/valopur/plan";
import type { Cycling } from "../Cycling";
import type { Failure, Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { type Story, until, wait } from "../story";
import { SOUTH } from "../villagers";
import { type Crime, DEALER, KALU, POURS } from "./Crime";
import type { Filming } from "./Filming";
import type { ReliefCrew } from "./ReliefCrew";
import { TalkScene } from "./TalkScene";
import type { VanChase } from "./VanChase";
import { SAYS } from "./reliefLines";

/** Far from the old house, on the other side of the path, they hide behind the trunk of the old banyan. */
const HERO: Point = [50.0, -71.15];
const MITU: Point = [50.95, -70.62];
/** Facing the old house from there; and half to each other when they talk. */
const FACING = 2.58;
const TALK = { hero: 0.72, mitu: -1.75 };
/** The camera looks past the tree, and draws the picture near: how wide it sees before and after. */
const LENS = new THREE.Vector3(52.95, 1.25, -70.97);
const FOV = { wide: 38, near: 10.8 };
/** Seconds until the picture is near. */
const ZOOMS = 1.5;
/** The middle of the picture with the mouse in the middle, and how far the mouse turns it; radians. */
const AIM = { across: 0.4, up: -0.045, mouseX: 0.25, mouseY: 0.11 };
/** So near to the middle of the picture the proof has to be, in radians. */
const NEAR = 0.041;
/** From the camera to the rice, in metres. */
const FAR = 12.9;
/** Kalu looks round again and again: seconds from one time to the next, and how long he looks. */
const LOOKS = { every: 6.2, long: 2.3 };
/** So near to the old house nobody goes openly: there he hides at once. */
const [HX, HZ] = [58, -82.4];
const OPENLY = 7.6;

type Proof = "sacks" | "pouring" | "money";
const PROOFS: Record<Proof, { wanted: string; done: string }> = {
  sacks: { wanted: "ছাপ মারা বস্তা", done: "সরকারি ছাপ মারা বস্তার ছবি উঠেছে!" },
  pouring: { wanted: "চাল ঢালা", done: "নতুন বস্তায় চাল ঢালার ছবি উঠেছে!" },
  money: { wanted: "ডিলারের হাতে টাকা", done: "ডিলারের হাতে টাকার ছবি উঠেছে!" },
};
const SACKS = new THREE.Vector3(55.75, 0.38, -83.75);

const CAUGHT: Failure = {
  title: "কালু দেখে ফেলেছে",
  text: "কালু এদিকে তাকালে ছবির কোনাগুলো লাল হয়। তখন ক্লিক কোরো না, সে মুখ ফেরালে ছবি তোলো।",
};

/**
 * Mission ছ, fifth step: at the old house the rice of the relief goes into new sacks. Shanto and
 * Mitu hide, and the player takes three pictures with her camera.
 */
export class PhotoScene extends TalkScene {
  readonly name = "photo";
  override readonly ridesIn = true;
  private readonly crew: ReliefCrew;
  private readonly kalu: Character;
  private readonly mitu: Character;
  private readonly cycling: Cycling;
  private readonly chase: VanChase;
  private readonly crime: Crime;
  private readonly filming: Filming;
  private readonly mask: FaceMask;
  private readonly found = new Set<Proof>();
  /** The player looks through the camera. */
  private aims = false;
  private clicked = false;
  private retry = false;
  private readonly mouse = new THREE.Vector2();
  private readonly turned = new THREE.Vector2();
  private time = 0;
  /** How near the picture has come, 0..1. */
  private zoomed = 0;

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    cycling: Cycling,
    crew: ReliefCrew,
    kalu: Character,
    mitu: Character,
    chase: VanChase,
    crime: Crime,
    filming: Filming,
    mask: FaceMask,
  ) {
    super(game, hero, screen, mark, letter, folk, [
      { body: kalu, seated: false },
      { body: mitu, seated: false },
      { body: crew.dealer, seated: false, stranger: true },
      { body: crew.vanman, seated: false, stranger: true },
    ]);
    this.crew = crew;
    this.kalu = kalu;
    this.mitu = mitu;
    this.cycling = cycling;
    this.chase = chase;
    this.crime = crime;
    this.filming = filming;
    this.mask = mask;
    this.stage.room = 5;
    this.axis.set(-1, 0, 0.3).normalize();
  }

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 24;
    return near && this.marker.shown ? "বড় বটগাছটার আড়ালে লাল চিহ্নে লুকাও" : null;
  }

  protected override starts(): boolean {
    const { x, z } = this.hero.root.position;
    return super.starts() || Math.hypot(x - HX, z - HZ) < OPENLY;
  }

  override answer(): void {
    this.retry = true;
  }

  protected override halt(): void {
    if (this.cycling.busy) this.cycling.halt();
    else super.halt();
  }

  protected override settle(): void {
    // Kalu must not see it either, and it is out of the picture
    this.cycling.parkAt(45.95, -66.15, 2.31);
  }

  protected *visit(): Story {
    const { crew, screen, film, mitu } = this;
    yield* this.open();
    void crew.load();
    yield* until(() => crew.loaded);
    yield* this.pass("একটু পরে", () => this.prepare());
    yield* this.watch();
    while (!(yield* this.shootAll())) yield* this.fail();

    // three pictures are enough
    this.filming.carried = true;
    this.onUs(6);
    this.filming.atOnce();
    this.feel("happy", this.hero, mitu);
    yield* wait(0.2);
    screen.set({ black: false });
    yield* wait(0.5);
    yield* film.say(mitu, SAYS.got);
    yield* wait(0.4);
    yield* this.close([49.7, -69.9], -Math.PI / 2);
  }

  /** Behind the black picture everybody takes his place. */
  private prepare(): void {
    const { crew, kalu, mitu, hero, chase, crime, filming } = this;
    const { dealer, vanman } = crew;
    crew.show(dealer, vanman);
    this.mask.on = false;
    chase.alight();
    chase.unload();
    this.put(vanman, POURS, SOUTH);
    this.put(dealer, DEALER, 0);
    this.put(kalu, KALU, 0);
    this.face(dealer, kalu);
    this.face(kalu, dealer);
    for (const who of [vanman, dealer]) this.still(who);
    this.feel("angry", kalu);
    this.feel("happy", dealer);
    this.feel("worried", vanman);
    crime.show(true);
    this.crouch();
    filming.carried = true;
    filming.atOnce();
    this.feel("angry", hero);
    this.feel("worried", mitu);
  }

  /** Both on one knee behind the tree; talk = turned to each other. */
  private crouch(talk = false): void {
    const { hero, mitu, kalu } = this;
    this.put(hero, HERO, talk ? TALK.hero : FACING);
    this.put(mitu, MITU, talk ? TALK.mitu : FACING);
    for (const who of [hero, mitu]) {
      this.lies(who);
      who.play("crouch", 0);
    }
    this.look(hero, talk ? mitu : kalu);
    this.look(mitu, talk ? hero : kalu);
    this.fold(mitu, true);
  }

  /** Both talk behind the tree; far away one sees the old house. */
  private onUs(seconds: number): void {
    this.crouch(true);
    this.film.shoot([48.95, 1.3, -68.75], [49.05, 1.28, -68.9], [50.55, 0.93, -71.0], 34, seconds, 1.35);
  }

  /** What they see there, before the player takes the camera. */
  private *watch(): Story {
    const { film, screen, hero, mitu, crew, kalu } = this;
    const { dealer } = crew;
    // past them and the tree to the old house
    film.shoot([49.75, 1.85, -66.6], [49.95, 1.8, -66.9], [55.4, 0.95, -76.1], 46, 5);
    yield* wait(0.3);
    screen.set({ black: false });
    yield* wait(1.8);
    this.onUs(6);
    yield* wait(0.3);
    yield* film.say(mitu, SAYS.came);
    film.shoot([55.9, 1.6, -79.6], [56.2, 1.55, -79.8], [57.7, 0.95, -82.5], 38, 4);
    film.speak(dealer, SAYS.pour);
    yield* wait(2.6);
    film.shoot([58.5, 1.66, -80.2], [58.6, 1.65, -80.35], [60.2, 1.4, -82.4], 31, 5);
    yield* wait(SAYS.pour.length - 2.4);
    film.silence();
    this.portrait(kalu, dealer, 4, 32);
    yield* wait(0.25);
    yield* film.say(kalu, SAYS.money);
    this.onUs(8);
    yield* wait(0.3);
    yield* film.say(hero, SAYS.photo);
  }

  // ---- the pictures ----

  /** The player looks through the camera. True when he has all three, false when Kalu has seen him. */
  private *shootAll(): Generator<void, boolean, number> {
    const { screen, found, filming, mitu, hero, folk } = this;
    screen.set({ black: true, line: null });
    yield* wait(0.5);
    found.clear();
    this.clicked = false;
    this.time = this.zoomed = 0;
    this.mouse.set(0, 0);
    this.turned.set(0, 0);
    filming.carried = false;
    // they would be in the picture
    folk.hide(mitu);
    hero.root.position.copy(this.on([50.5, -70.8]));
    this.aims = true;
    screen.set({ black: false, film: false, part: "menu", photos: 0, watched: false });
    let words: string | null = null;
    let left = 0;
    while (found.size < 3) {
      const dt = yield;
      this.kaluLooks(dt);
      left -= dt;
      const wanted = (Object.keys(PROOFS) as Proof[]).filter((one) => !found.has(one));
      const help = `মাউস ঘুরিয়ে মাঝখানে এনে ক্লিক করো: ${wanted.map((one) => PROOFS[one].wanted).join(", ")}`;
      screen.set({ hint: left > 0 ? words : help });
      if (!this.clicked) continue;
      this.clicked = false;
      AudioManager.get().playEffect("shutter.mp3", 0.8);
      if (screen.view.watched) return false;
      const proof = this.inMiddle();
      if (proof && !found.has(proof)) {
        found.add(proof);
        screen.set({ photos: found.size });
        words = PROOFS[proof].done;
      } else words = proof ? "এই ছবি আগেই তোলা হয়েছে" : "ছবির মাঝখানে কোনো প্রমাণ নেই";
      left = 1.7;
    }
    yield* wait(1);
    yield* this.lower();
    return true;
  }

  /** The camera goes down again. */
  private *lower(): Story {
    this.screen.set({ part: "busy", hint: null, black: true });
    yield* wait(0.5);
    this.aims = false;
    this.face(this.kalu, this.crew.dealer);
    this.screen.set({ film: true, photos: null, watched: false });
  }

  /** Kalu has seen the camera: once more from the first picture. */
  private *fail(): Story {
    const { screen, kalu, film } = this;
    this.retry = false;
    this.feel("angry", kalu);
    screen.set({ part: "busy", hint: null });
    AudioManager.get().playVoice(SAYS.who.file);
    screen.set({ line: { name: SAYS.who.name, text: SAYS.who.text } });
    yield* wait(SAYS.who.length);
    film.silence();
    screen.set({ part: "menu", failed: CAUGHT, photos: null });
    yield* until(() => this.retry);
    screen.set({ failed: null });
    yield* this.lower();
  }

  private kaluLooks(dt: number): void {
    const { kalu, crew, screen } = this;
    this.time += dt;
    const now = this.time % LOOKS.every;
    const turns = now > LOOKS.every - LOOKS.long - 0.45;
    this.face(kalu, turns ? LENS : crew.dealer);
    screen.set({ watched: now > LOOKS.every - LOOKS.long });
  }

  /** What is in the middle of the picture now. */
  private inMiddle(): Proof | null {
    const ahead = this.game.camera.getWorldDirection(new THREE.Vector3());
    const places: Record<Proof, THREE.Vector3> = {
      sacks: SACKS,
      pouring: this.crime.pouring.clone().setY(this.crime.pouring.y - 0.12),
      money: this.crime.cash,
    };
    let best: Proof | null = null;
    let nearest = NEAR;
    for (const one of Object.keys(places) as Proof[]) {
      const off = ahead.angleTo(places[one].clone().sub(LENS));
      if (off < nearest) [best, nearest] = [one, off];
    }
    return best;
  }

  point(x: number, y: number): boolean {
    this.mouse.set(x, y);
    return false;
  }

  pick(): void {
    if (this.aims && this.screen.view.photos !== null) this.clicked = true;
  }

  override finish(dt: number): void {
    super.finish(dt);
    if (!this.running || !this.aims) return;
    const { game, turned, mouse } = this;
    turned.lerp(mouse, 1 - Math.exp(-7 * dt));
    const across = AIM.across + turned.x * AIM.mouseX;
    const up = AIM.up + turned.y * AIM.mouseY;
    const { camera } = game;
    camera.position.copy(LENS);
    // a camera in two hands never stands quite still
    const sways = Math.sin(this.time * 1.7) * 0.0013;
    camera.lookAt(
      LENS.x + Math.sin(across + sways) * Math.cos(up),
      LENS.y + Math.sin(up - sways * 0.7),
      LENS.z - Math.cos(across + sways) * Math.cos(up),
    );
    camera.updateMatrixWorld();
    this.zoomed = Math.min(1, this.zoomed + dt / ZOOMS);
    game.setLens(THREE.MathUtils.lerp(FOV.wide, FOV.near, THREE.MathUtils.smootherstep(this.zoomed, 0, 1)));
    game.filmLight = 1.08;
    game.focusPicture(camera.getWorldDirection(this.tmp).multiplyScalar(FAR).add(LENS));
  }

  protected override tidy(): void {
    const { crew, crime, hero, mitu, filming } = this;
    this.aims = false;
    filming.carried = false;
    crime.show(false);
    for (const who of [hero, mitu]) {
      this.stands(who);
      who.play("idle", 0);
    }
    crew.show();
    AudioManager.get().playNearby("rice.mp3", 0);
  }

  protected override hands(dt: number): void {
    const { crew, crime } = this;
    crime.finish(dt, crew.vanman, crew.dealer);
    AudioManager.get().playNearby("rice.mp3", crime.on ? 0.35 : 0);
  }
}
