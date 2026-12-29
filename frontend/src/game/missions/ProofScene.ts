import * as THREE from "three";
import { AudioManager } from "../../audio/AudioManager";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import { freeMemory } from "../../engine/freeMemory";
import { CHAIRS, type MeetingGround } from "../../world/props/MeetingGround";
import { Television } from "../../world/props/Television";
import type { Point } from "../../world/valopur/plan";
import type { Cycling } from "../Cycling";
import type { Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { MERCIES, type Mercy, useMissions } from "../missionStore";
import { type Story, until, wait } from "../story";
import { SOUTH } from "../villagers";
import { Audience } from "./Audience";
import type { Line } from "./Film";
import { Action } from "./FilmScene";
import type { PosterCrew } from "./PosterCrew";
import { TalkScene } from "./TalkScene";
import { axes } from "./body";
import { applaud, touchShoulder } from "./gestures";
import { SAYS } from "./posterLines";

/** Shanto before the first bench, the television beside him. */
const HERO: Point = [-4.1, -63.75];
/** Before the headman, who lays his hand on his shoulder. */
const NEARER: Point = [-4.2, -63.7];
const TV: Point = [-1.75, -64.2];
const TEACHER: Point = [-5.6, -64.1];
const HEADMAN: Point = [-4.92, -63.5];
const RAHIM: Point = [-6.6, -62.45];
const VILLAGER: Point = [-3.0, -62.35];
const BABU: { from: Point; at: Point } = { from: [2.4, -62.2], at: [-3.4, -63.45] };
const MITU: Point = [-0.7, -63.95];
/** After the meeting Babu calls him aside, to the edge of the field. */
const ASIDE: { hero: Point; babu: Point; from: Point } = { hero: [8.7, -57.2], babu: [7.7, -57.75], from: [6.2, -60.2] };

/** Whoever looks to the school has the sun behind him, and needs a brighter picture. */
const AGAINST_SUN = 1.55;

const DECIDES: Record<Mercy, Line> = { forgive: SAYS.forgive, court: SAYS.court };

/** Everybody who plays here. */
export interface ProofCast {
  headman: Character;
  teacher: Character;
  rahim: Character;
  mitu: Character;
  crew: PosterCrew;
}

/**
 * Mission ঞ, last step: before the whole village Shanto shows his book and the video. The player
 * decides about Babu; then the people want Shanto as their leader, and the headman allows it.
 */
export class ProofScene extends TalkScene {
  readonly name = "proof";
  override readonly ridesIn = true;
  private readonly people: ProofCast;
  private readonly cycling: Cycling;
  private readonly tv: Television;
  private readonly audience: Audience;
  private readonly book: THREE.Mesh;
  private readonly raises = new Action();
  private readonly touches = new Action();
  private readonly blesses = new Action();
  private readonly claps = new Action();
  private answered: number | null = null;
  private murmur = 0;
  private time = 0;

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    cycling: Cycling,
    cast: ProofCast,
    ground: MeetingGround,
    tv: Television,
  ) {
    const { headman, teacher, rahim, mitu, crew } = cast;
    super(game, hero, screen, mark, letter, folk, [
      ...[headman, teacher, rahim, mitu].map((body) => ({ body, seated: false })),
      ...[crew.villager, crew.babu].map((body) => ({ body, seated: false, stranger: true })),
    ]);
    this.people = cast;
    this.cycling = cycling;
    this.tv = tv;
    this.audience = new Audience(folk, ground);
    this.stage.at.set(-4, 0, -61);
    this.stage.room = 11;
    this.marker.reach = 1.9;
    this.axis.set(0.35, 0, 1).normalize();
    this.book = accountBook();
    game.scene.add(this.book);
    const [x, z] = TV;
    tv.root.position.set(x, game.groundAt(x, z), z);
    tv.root.rotation.y = -0.12;
  }

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 12;
    return near && this.marker.shown ? "গ্রামের সবাই এসেছে। প্রমাণ দেখাতে লাল চিহ্নের কাছে যাও" : null;
  }

  override answer(i: number): void {
    if (this.screen.view.part === "menu") this.answered = i;
  }

  protected override halt(): void {
    if (this.cycling.busy) this.cycling.halt();
    else super.halt();
  }

  protected override settle(): void {
    this.cycling.parkAt(13.6, -54.4, 2.2);
  }

  protected *visit(): Story {
    const { crew } = this.people;
    yield* this.open();
    void crew.load();
    yield* until(() => crew.loaded);
    this.prepare();
    yield* this.demand();
    yield* this.video();
    yield* this.decide();
    yield* this.leader();
    yield* this.pass("একটু পরে", () => this.goAside());
    yield* this.secret();
    yield* this.close([10.6, -56], 1.2);
  }

  // ---- the parts of the film ----

  /** Behind the black picture everybody takes his place. */
  private prepare(): void {
    const { hero, audience } = this;
    const { headman, teacher, rahim, mitu, crew } = this.people;
    crew.show(crew.villager);
    audience.gather();
    audience.target = new THREE.Vector3(HERO[0], 1.6, HERO[1]);
    this.stands(headman);
    this.sit(headman, CHAIRS[0]);
    this.put(teacher, TEACHER, SOUTH);
    this.put(hero, HERO, SOUTH);
    this.put(rahim, RAHIM, Math.PI);
    this.put(mitu, MITU, SOUTH - 0.3);
    this.put(crew.villager, VILLAGER, Math.PI);
    this.face(hero, crew.villager);
    for (const who of [headman, teacher, rahim, mitu, crew.villager]) this.look(who, hero);
    this.fold(mitu);
    this.fold(teacher);
    this.feel("calm", hero, teacher, headman);
    this.feel("angry", crew.villager);
    this.feel("worried", mitu, rahim);
  }

  /** They want to see where their money is; he shows the book. */
  private *demand(): Story {
    const { hero, screen, film, audience } = this;
    const { teacher, crew } = this.people;
    this.murmur = 0.5;
    film.shoot([-9.4, 3.0, -51.8], [-7.8, 2.7, -53.2], [-3.6, 1.3, -64], 46, 5);
    yield* wait(0.3);
    screen.set({ black: false });
    yield* wait(2.2);
    this.murmur = 0.15;
    yield* this.tell(crew.villager, hero, SAYS.demand, "angry");
    this.raises.on = true;
    this.still(hero);
    this.face(hero, new THREE.Vector3(-4, 1.2, -58));
    film.shoot([-3.3, 1.66, -61.7], [-3.4, 1.65, -61.85], [-4.1, 1.55, -63.75], 31, 6);
    yield* wait(0.3);
    yield* film.say(hero, SAYS.shown);
    this.face(teacher, new THREE.Vector3(-4, 1.2, -58));
    this.unfold(teacher);
    this.feel("happy", teacher);
    film.shoot([-4.7, 1.68, -62.2], [-4.8, 1.67, -62.3], [-5.6, 1.52, -64.1], 31, 6);
    yield* wait(0.3);
    yield* film.say(teacher, SAYS.matched);
    this.feel("surprised", crew.villager);
    this.look(crew.villager, audience.target);
    film.shoot([-3.9, 1.75, -64.4], [-4.0, 1.72, -64.3], [-3.6, 1.15, -60.6], 48, 3, 1.35);
    this.murmur = 0.35;
    yield* wait(1.5);
    this.raises.on = false;
  }

  /** The old television shows who comes at night. */
  private *video(): Story {
    const { hero, film, audience, tv } = this;
    const { rahim, headman, teacher, mitu, crew } = this.people;
    const { villager, babu } = crew;
    const glass = new THREE.Vector3(TV[0], this.on(TV).y + Television.SCREEN_HIGH, TV[1] + 0.2);
    this.murmur = 0.1;
    this.portrait(hero, villager, 5);
    this.feel("calm", hero);
    yield* wait(0.2);
    yield* film.say(hero, SAYS.look);
    tv.on = true;
    audience.target = glass;
    for (const who of [rahim, headman, teacher, villager, mitu, hero]) this.look(who, glass);
    film.shoot([-4.9, 2.15, -59.7], [-4.5, 2.0, -60.2], [-1.9, 1.15, -64.2], 40, 4);
    yield* wait(1.5);
    const near = glass.clone();
    film.shoot([near.x - 0.02, near.y + 0.03, near.z + 1.25], [near.x - 0.05, near.y + 0.01, near.z + 0.95], [near.x - 0.07, near.y, near.z - 0.2], 36, 5);
    yield* wait(3.4);
    this.feel("surprised", villager, rahim, headman, teacher);
    film.shoot([-1.9, 1.7, -63.6], [-2.1, 1.7, -63.4], [-4.6, 1.15, -60.6], 50, 3, 1.35);
    this.murmur = 1;
    yield* wait(1.4);

    // Mitu has not let him go; he comes with his head down
    crew.show(villager, babu);
    this.put(babu, BABU.from, -1.4);
    this.feel("sad", babu);
    this.look(babu, new THREE.Vector3(-3, 0.4, -63.6));
    this.send(babu, BABU.at, 1.1);
    for (const who of [rahim, headman, teacher, villager, mitu, hero]) this.look(who, babu);
    audience.target = new THREE.Vector3(BABU.at[0], 1.5, BABU.at[1]);
    this.face(villager, babu);
    this.feel("angry", villager);
    film.shoot([1.6, 1.9, -59.6], [1.2, 1.85, -59.9], [-2.0, 1.2, -62.8], 44, 5);
    yield* wait(1.1);
    yield* film.say(villager, SAYS.seize);
    yield* until(() => !this.walks(babu));
    this.face(babu, hero);
    this.face(hero, babu);
    this.murmur = 0.12;
    tv.on = false;
    yield* wait(0.2);
    yield* this.tell(babu, hero, SAYS.sorry, "sad");
  }

  /** To forgive, or to let the village judge: the player decides, and the game remembers it. */
  private *decide(): Story {
    const { hero, screen, film } = this;
    const { headman, crew } = this.people;
    const { babu, villager } = crew;
    this.murmur = 0;
    this.feel("calm", hero);
    this.portrait(hero, babu, 30);
    this.answered = null;
    screen.set({ part: "menu", answers: MERCIES.map((one) => ({ text: DECIDES[one].text, used: false })) });
    yield* until(() => this.answered !== null);
    screen.set({ part: "busy", answers: null });
    const mercy = MERCIES[this.answered!];
    useMissions.getState().judge(mercy);
    if (mercy === "forgive") {
      this.touches.on = true;
      yield* this.tell(hero, babu, SAYS.forgive, "calm");
      yield* this.tell(babu, hero, SAYS.forgiven, "sad");
      this.touches.on = false;
      this.feel("calm", villager);
    } else {
      this.feel("worried", babu);
      yield* this.tell(hero, babu, SAYS.court, "calm");
      this.rise(headman, HEADMAN);
      this.face(headman, babu);
      this.look(babu, headman);
      film.shoot([-3.75, 1.72, -61.9], [-3.85, 1.7, -62.0], [-5.1, 1.5, -63.45], 32, 7);
      this.look(hero, headman);
      yield* wait(0.35);
      yield* film.say(headman, SAYS.verdict);
      this.feel("calm", villager);
    }
    this.applause();
    film.shoot([-4.5, 2.2, -66.4], [-4.45, 2.15, -66.2], [-4.3, 0.95, -58], 50, 4, 1.3);
    yield* wait(1.9);
    this.claps.on = this.audience.claps.on = false;
  }

  /** The people want him as their leader; only the headman can allow it. */
  private *leader(): Story {
    const { hero, film, audience, blesses } = this;
    const { headman, rahim, teacher, mitu, crew } = this.people;
    const { babu, villager } = crew;
    crew.show(villager);
    this.put(babu, [3, -96], 0);
    this.face(rahim, new THREE.Vector3(-4, 1.2, -58));
    audience.target = new THREE.Vector3(RAHIM[0], 1.5, RAHIM[1]);
    film.shoot([-5.4, 1.66, -60.3], [-5.5, 1.65, -60.4], [-6.6, 1.45, -62.45], 32, 4);
    yield* wait(0.3);
    this.feel("happy", rahim);
    yield* film.say(rahim, SAYS.want);
    this.murmur = 0.5;
    this.applause();
    audience.target = new THREE.Vector3(HERO[0], 1.6, HERO[1]);
    film.shoot([-9.2, 2.6, -53.2], [-8.6, 2.45, -53.9], [-4.4, 1.25, -63.2], 42, 4);
    yield* wait(1.8);
    this.murmur = 0;
    this.claps.on = audience.claps.on = false;

    this.rise(headman, HEADMAN);
    this.put(hero, NEARER, -1.4);
    this.put(rahim, RAHIM, Math.PI);
    this.face(hero, headman);
    this.face(headman, hero);
    for (const who of [rahim, teacher, villager, mitu]) this.look(who, headman);
    this.feel("calm", hero, headman);
    yield* this.tell(hero, headman, SAYS.permit, "calm");
    yield* this.tell(headman, hero, SAYS.worthy, "happy");
    blesses.on = true;
    this.still(headman);
    this.pair(headman, hero, 2.5, 36, 6);
    yield* wait(0.5);
    yield* film.say(headman, SAYS.leader);
    this.feel("happy", hero, teacher, rahim, villager, mitu, headman);
    this.applause();
    this.murmur = 0.6;
    film.shoot([-3.4, 2.7, -53.6], [-3.7, 2.4, -55.2], [-4.4, 1.3, -63.4], 42, 6);
    yield* wait(2.8);
    this.murmur = 0.1;
    this.claps.on = audience.claps.on = false;
    blesses.on = false;
    yield* this.tell(hero, headman, SAYS.thanks, "happy");
    yield* wait(0.4);
  }

  /** Behind a black picture: the benches are empty, and Babu waits for him. */
  private goAside(): void {
    const { hero, audience, tv } = this;
    const { headman, teacher, rahim, mitu, crew } = this.people;
    audience.dismiss();
    tv.root.visible = false;
    for (const who of [headman, teacher, rahim]) this.folk.hide(who);
    crew.show(crew.babu);
    this.put(hero, ASIDE.hero, -1.9);
    this.put(crew.babu, ASIDE.from, 0.7);
    this.put(mitu, [12.4, -55.6], 1.2);
    this.look(hero, crew.babu);
    this.look(crew.babu, hero);
    this.feel("happy", hero);
    this.feel("worried", crew.babu);
    this.axis.set(0.3, 0, 1).normalize();
  }

  /** Here the next mission begins: somebody near to him has told of the money. */
  private *secret(): Story {
    const { hero, film, screen } = this;
    const { babu } = this.people.crew;
    film.shoot([10.9, 1.8, -53.9], [10.6, 1.75, -54.2], [7.8, 1.2, -57.8], 42, 5);
    this.send(babu, ASIDE.babu, 1.5);
    yield* wait(0.3);
    screen.set({ black: false });
    yield* until(() => !this.walks(babu));
    this.face(babu, hero);
    this.face(hero, babu);
    yield* wait(0.2);
    yield* this.tell(babu, hero, SAYS.inside, "worried");
    yield* this.tell(hero, babu, SAYS.shocked, "surprised");
    yield* this.tell(babu, hero, SAYS.close, "worried");
    this.feel("worried", hero);
    this.look(hero, new THREE.Vector3(2, 1.6, -52));
    film.shoot([7.6, 1.7, -55.6], [7.7, 1.69, -55.75], [8.68, 1.58, -57.2], 27, 5);
    yield* wait(2.6);
  }

  // ---- small things ----

  protected override portrait(...[who, other, seconds, fov]: Parameters<TalkScene["portrait"]>): void {
    const { crew } = this.people;
    const dark = who === crew.villager || (who === crew.babu && who.root.position.z < -60);
    super.portrait(who, other, seconds, fov, dark ? AGAINST_SUN : 1);
  }

  private sit(who: Character, at: Point): void {
    this.put(who, at, SOUTH);
    who.play("sit", 0);
    this.lies(who);
  }

  /** Behind a cut he has stood up. */
  private rise(who: Character, at: Point): void {
    this.put(who, at, SOUTH);
    this.stands(who);
    who.play("idle", 0);
  }

  private applause(): void {
    this.claps.on = this.audience.claps.on = true;
    AudioManager.get().playEffect("clap.mp3", 0.75);
  }

  protected override tidy(): void {
    const { headman, crew } = this.people;
    for (const action of [this.raises, this.touches, this.blesses, this.claps]) action.stop();
    this.murmur = 0;
    AudioManager.get().playNearby("murmur.mp3", 0);
    this.tv.on = false;
    this.book.visible = false;
    this.stands(headman);
    this.axis.set(0.35, 0, 1).normalize();
    crew.show();
  }

  protected override hands(dt: number): void {
    const { hero, audience, people } = this;
    this.time += dt;
    this.tv.update(dt);
    audience.finish(dt);
    touchShoulder(hero, "Right", people.crew.babu, this.touches.update(dt, 4));
    touchShoulder(people.headman, "Right", hero, this.blesses.update(dt, 4));
    const claps = this.claps.update(dt, 5);
    [people.teacher, people.rahim, people.mitu, people.crew.villager].forEach((who, i) => applaud(who, this.time + i * 0.21, claps));
    this.showBook(this.raises.update(dt, 4));
    AudioManager.get().playNearby("murmur.mp3", this.murmur);
  }

  /** He holds the closed book up, so that also those behind can see it. */
  private showBook(up: number): void {
    const { hero, book } = this;
    book.visible = up > 0.05;
    if (!book.visible) return;
    const { pose, root } = hero;
    const { ahead, right } = axes(root.rotation.y);
    const shoulder = pose.worldPosition("RightArm", new THREE.Vector3());
    const wrist = shoulder.clone().addScaledVector(ahead, 0.3).addScaledVector(right, 0.16);
    wrist.y += 0.1;
    pose.reach("Right", wrist, right.clone().multiplyScalar(0.8).setY(-0.7).normalize(), up);
    pose.aimHand("Right", { fingers: new THREE.Vector3(0, 0.95, 0).addScaledVector(right, -0.3), palm: ahead }, up);
    pose.curlFingers("Right", 0.02, up);
    root.updateMatrixWorld(true);
    const palm = pose.worldPosition("RightHandMiddle1", new THREE.Vector3());
    // its back lies in his hand, the cover looks to the people
    book.position.copy(palm).addScaledVector(ahead, 0.055);
    book.position.y += 0.05;
    book.rotation.set(0, root.rotation.y, 0);
  }

  override dispose(): void {
    super.dispose();
    freeMemory(this.book);
  }
}

/** Mitu's account book, closed. */
function accountBook(): THREE.Mesh {
  const canvas = document.createElement("canvas");
  canvas.width = 420;
  canvas.height = 600;
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#1f4a3a";
  c.fillRect(0, 0, 420, 600);
  c.fillStyle = "#efe6cc";
  c.fillRect(70, 130, 280, 170);
  c.fillStyle = "#6b2320";
  c.textAlign = "center";
  c.font = '700 58px "Hind Siliguri", sans-serif';
  c.fillText("হিসাবের", 210, 205);
  c.fillText("খাতা", 210, 270);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const cover = new THREE.MeshStandardMaterial({ map, roughness: 0.7 });
  const side = new THREE.MeshStandardMaterial({ color: "#e6dcc0", roughness: 0.95 });
  const book = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.3, 0.022), [side, side, side, side, cover, cover]);
  book.castShadow = true;
  book.visible = false;
  book.userData.moves = true;
  return book;
}
