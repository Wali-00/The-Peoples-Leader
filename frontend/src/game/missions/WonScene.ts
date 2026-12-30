import type * as THREE from "three";
import { AudioManager } from "../../audio/AudioManager";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import type { Garland } from "../../world/props/Garland";
import type { Phone } from "../../world/props/Phone";
import type { TallySheet } from "../../world/props/TallySheet";
import type { Point } from "../../world/valopur/plan";
import type { Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { useMissions } from "../missionStore";
import { type Story, until, wait } from "../story";
import { EAST, WEST } from "../villagers";
import type { Crowd } from "./Crowd";
import { Action } from "./FilmScene";
import type { MpCrew } from "./MpCrew";
import { TalkScene } from "./TalkScene";
import { eyesOf } from "./body";
import { applaud, readPage, telephone } from "./gestures";
import { result } from "./mp";
import { SAYS } from "./mpLines";

const TEACHER: Point = [-3.7, -62.1];
const HERO: Point = [-1.6, -62.7];
const MITU: Point = [-1.5, -63.95];
const KALU: Point = [-0.5, -63.2];
const RAJU: Point = [-0.55, -62.2];
const JAKIR: Point = [-1.7, -61.3];
const GRANNY: Point = [-0.9, -60.8];
/** Moti Sardar stands alone in the dark, outside the gate. */
const SARDAR: [x: number, z: number, turned: number] = [19.6, -49.2, -2.1];
/** Seconds in which the votes are counted on the screen. */
const COUNTS = 5;

export interface WonCast {
  teacher: Character;
  kalu: Character;
  mitu: Character;
}

/** Mission ন, third step: the evening of the election. The village has its own member of parliament. */
export class WonScene extends TalkScene {
  readonly name = "won";
  private readonly crew: MpCrew;
  private readonly people: WonCast;
  private readonly crowd: Crowd;
  private readonly sheet: TallySheet;
  private readonly garland: Garland;
  private readonly phone: Phone;
  /** Behind the black picture: it is evening, and the village has come. */
  private readonly evening: () => void;
  private readonly reads = new Action();
  private readonly calls = new Action();
  private crowned = false;
  private murmur = 0;
  private time = 0;

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    crew: MpCrew,
    people: WonCast,
    crowd: Crowd,
    { sheet, garland }: { sheet: TallySheet; garland: Garland },
    phone: Phone,
    evening: () => void,
  ) {
    super(game, hero, screen, mark, letter, folk, [
      ...[people.teacher, people.kalu, people.mitu].map((body) => ({ body, seated: false })),
      ...[crew.raju, crew.jakir, crew.granny, crew.sardar].map((body) => ({ body, seated: false, stranger: true })),
    ]);
    this.crew = crew;
    this.people = people;
    this.crowd = crowd;
    this.sheet = sheet;
    this.garland = garland;
    this.phone = phone;
    this.evening = evening;
    this.stage.at.set(-1, 0, -62);
    this.stage.room = 9;
    this.axis.set(0, 0, 1);
  }

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 12;
    return near && this.marker.shown ? "তিনজনই ভোট দিচ্ছেন। ফল শুনতে লাল চিহ্নের কাছে দাঁড়াও" : null;
  }

  protected *visit(): Story {
    const { hero, crew, people, film, screen, crowd } = this;
    const { teacher, kalu, mitu } = people;
    const { raju, jakir, granny } = crew;
    yield* this.open();
    yield* until(() => crew.loaded);
    yield* this.pass("সন্ধ্যায়, ভোট গোনা শেষে", this.evening);
    crew.show(raju, jakir, granny);
    this.put(teacher, TEACHER, EAST);
    const near: [Character, Point][] = [[hero, HERO], [mitu, MITU], [kalu, KALU], [raju, RAJU], [jakir, JAKIR], [granny, GRANNY]];
    for (const [who, at] of near) {
      this.put(who, at, WEST);
      this.look(who, teacher);
    }
    this.look(teacher, hero);
    this.still(teacher);
    this.fold(mitu);
    this.fold(kalu);
    this.feel("worried", mitu, raju, kalu, jakir, granny);
    this.feel("calm", hero, teacher);
    this.reads.on = true;
    crowd.target = this.on(TEACHER).setY(1.6);
    this.murmur = 0.45;
    film.shoot([-6.1, 2.4, -58.9], [-5.6, 2.25, -59.4], [-0.6, 1.05, -62.3], 46, COUNTS + 2);
    yield* wait(0.3);
    screen.set({ black: false });
    yield* wait(0.8);
    screen.set({ tally: result(useMissions.getState()) });
    yield* wait(COUNTS);
    this.murmur = 0.1;
    this.portrait(teacher, hero, SAYS.won.length + 1, 32);
    this.feel("happy", teacher);
    yield* wait(0.2);
    yield* film.say(teacher, SAYS.won);
    screen.set({ tally: null });
    yield* this.cheer();
    yield* this.shadow();
    yield* this.close([1.4, 46.4], WEST);
  }

  /** The whole field claps, and Shanto wears a garland. */
  private *cheer(): Story {
    const { hero, film, people, crew } = this;
    const { mitu, kalu } = people;
    this.reads.on = false;
    this.crowned = true;
    this.unfold(mitu);
    this.unfold(kalu);
    const friends = [mitu, kalu, crew.raju, crew.jakir, crew.granny, people.teacher];
    this.feel("happy", hero, ...friends);
    for (const one of friends) this.look(one, hero);
    this.crowd.target = this.on(HERO).setY(1.6);
    this.murmur = 0;
    this.crowd.applaud(5);
    AudioManager.get().playEffect("clap.mp3", 0.8);
    film.shoot([-3.5, 1.72, -61.0], [-3.25, 1.7, -61.15], [-1.4, 1.42, -62.9], 40, 4);
    yield* wait(2.4);
    film.shoot([-5.7, 3, -66.2], [-5.4, 2.9, -65.9], [-0.4, 1.0, -62.6], 48, 4);
    yield* wait(2.4);
  }

  /** Far away somebody does not clap: he telephones. */
  private *shadow(): Story {
    const { crew, film, phone } = this;
    const { sardar } = crew;
    crew.show(crew.raju, crew.jakir, crew.granny, sardar);
    const [x, z, turned] = SARDAR;
    this.put(sardar, [x, z], turned);
    this.still(sardar);
    this.feel("angry", sardar);
    this.calls.on = true;
    this.calls.far = 1;
    phone.root.visible = true;
    const eyes = eyesOf(sardar);
    film.shoot(
      [eyes.x - 1.25, eyes.y + 0.02, eyes.z - 1.05],
      [eyes.x - 1.12, eyes.y + 0.02, eyes.z - 0.94],
      [eyes.x, eyes.y - 0.06, eyes.z],
      33,
      4,
      1.2,
    );
    yield* wait(3.1);
  }

  protected override tidy(): void {
    this.murmur = 0;
    AudioManager.get().playNearby("murmur.mp3", 0);
    this.reads.stop();
    this.calls.stop();
    this.crowned = false;
    this.phone.root.visible = this.sheet.root.visible = false;
    this.garland.hide();
    this.screen.set({ tally: null });
  }

  protected override hands(dt: number): void {
    const { sheet, garland, hero, people, crew, phone } = this;
    AudioManager.get().playNearby("murmur.mp3", this.murmur);
    const far = this.reads.update(dt, 6);
    sheet.root.visible = far > 0.3;
    if (far > 0.02) readPage(people.teacher, sheet.root, sheet.size, eyesOf(people.teacher), far);
    this.time += dt;
    const claps = this.crowd.claps.far;
    if (claps > 0.02)
      [people.mitu, people.kalu, crew.raju, crew.jakir, crew.granny].forEach((one, i) => applaud(one, this.time * 0.95 + i * 0.6, claps));
    if (this.crowned) garland.wear(hero);
    if (this.calls.on) telephone(crew.sardar, phone.root, this.calls.update(dt));
  }
}
