import * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Player } from "../../entities/Player";
import type { Phone } from "../../world/props/Phone";
import type { Torch } from "../../world/props/Torch";
import type { Point } from "../../world/valopur/plan";
import type { Cycling } from "../Cycling";
import type { Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { wayTo } from "../steer";
import { type Story, wait } from "../story";
import { Action } from "./FilmScene";
import { carryTorch } from "./Sentry";
import { TalkScene } from "./TalkScene";
import type { TraitorCrew } from "./TraitorCrew";
import { axes } from "./body";
import { SAYS } from "./traitorLines";
import { LOOKOUTS, type Spot } from "./trap";

/** The pictures of the night are so much brighter. */
const MOONLIGHT = 1.9;
/** And a face in the dark. */
const FACES = 2.7;

/** Mission ট, fourth step: from his hiding place Shanto hears মন্টু telephone with Moti Sardar. */
export class SpotScene extends TalkScene {
  readonly name = "spot";
  override readonly ridesIn = true;
  /** He has found this place, and nobody has noticed him. */
  found: Spot | null = null;
  private readonly crew: TraitorCrew;
  private readonly torch: Torch;
  private readonly phone: Phone;
  private readonly cycling: Cycling;
  private readonly morning: { at: Point; turned: number };
  private readonly daybreak: () => Promise<void>;
  private readonly calls = new Action();

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    cycling: Cycling,
    crew: TraitorCrew,
    torch: Torch,
    phone: Phone,
    morning: { at: Point; turned: number },
    daybreak: () => Promise<void>,
  ) {
    super(game, hero, screen, mark, letter, folk, [{ body: crew.montu, seated: false, stranger: true }]);
    this.crew = crew;
    this.torch = torch;
    this.phone = phone;
    this.cycling = cycling;
    this.morning = morning;
    this.daybreak = daybreak;
    this.stage.room = 5;
  }

  /** The map shows all three places; no signal gives the right one away. */
  override get called(): boolean {
    return false;
  }

  hint(): string | null {
    return null;
  }

  protected override starts(): boolean {
    return this.found !== null;
  }

  protected override halt(): void {
    if (this.cycling.busy) this.cycling.halt();
    else super.halt();
  }

  protected override settle(): void {
    if (this.cycling.busy) this.cycling.alight();
  }

  protected *visit(): Story {
    const { hero, crew, film, screen, morning, stage, calls } = this;
    const { montu } = crew;
    const { post, hides, lit = 1 } = LOOKOUTS[this.found!];
    this.found = null;
    yield* this.open();
    const [him, me] = [this.on(post), this.on(hides)];
    stage.at.copy(him);
    const way = him.clone().sub(me).setY(0).normalize();
    const side = new THREE.Vector3(-way.z, 0, way.x);
    crew.show(montu);
    // he stands half turned away from the one who hides
    this.put(montu, post, wayTo(me, him) - 1.9);
    this.put(hero, hides, wayTo(me, him));
    this.lies(hero);
    hero.play("crouch", 0);
    this.look(hero, montu);
    this.still(montu);
    this.feel("doubtful", montu);
    this.feel("angry", hero);
    calls.on = true;
    calls.far = 1;
    this.torch.shown = true;
    this.phone.root.visible = true;

    // past Shanto to the man with the torch
    const at = (base: THREE.Vector3, along: number, aside: number, up: number): [number, number, number] => {
      const p = base.clone().addScaledVector(way, along).addScaledVector(side, aside);
      return [p.x, p.y + up, p.z];
    };
    film.shoot(at(me, -2.3, 0.95, 1.75), at(me, -1.9, 0.85, 1.6), at(him, 0, 0.1, 1.1), 40, 5, MOONLIGHT * lit);
    yield* wait(0.3);
    screen.set({ black: false });
    yield* wait(1.6);
    const { ahead, right } = axes(montu.root.rotation.y);
    const face = him.clone().addScaledVector(ahead, 1.5).addScaledVector(right, -0.75);
    const near = him.clone().addScaledVector(ahead, 1.4).addScaledVector(right, -0.66);
    film.shoot([face.x, him.y + 1.66, face.z], [near.x, him.y + 1.64, near.z], [him.x, him.y + 1.52, him.z], 32, 5, FACES * lit);
    yield* wait(0.3);
    yield* film.say(montu, SAYS.phone);
    this.feel("angry", montu);
    film.shoot(at(me, 1.75, -0.7, 1.25), at(me, 1.6, -0.62, 1.2), at(me, 0.1, 0, 0.98), 34, 5, FACES * lit);
    yield* wait(0.35);
    yield* film.say(hero, SAYS.only);
    yield* wait(0.4);
    yield* this.pass("পরদিন সকালে", async () => {
      this.away();
      await this.daybreak();
    });
    yield* this.close(morning.at, morning.turned);
  }

  /** Behind the black picture: the night is over. */
  private away(): void {
    this.calls.stop();
    this.torch.shown = false;
    this.phone.root.visible = false;
    this.crew.show();
    this.stands(this.hero);
    this.hero.play("idle", 0);
  }

  protected override tidy(): void {
    this.away();
  }

  protected override hands(dt: number): void {
    if (!this.running) return;
    const weight = this.calls.update(dt);
    if (weight < 0.02) return;
    const { montu } = this.crew;
    carryTorch(montu, this.torch, (x, z) => this.hero.ground(x, z));
    // the phone at his left ear
    const { ahead, right } = axes(montu.root.rotation.y);
    const { pose } = montu;
    const ear = pose.worldPosition("Head", new THREE.Vector3()).addScaledVector(right, -0.088).addScaledVector(ahead, 0.045);
    ear.y += 0.045;
    this.phone.root.position.copy(ear);
    this.phone.root.rotation.set(0, montu.root.rotation.y - Math.PI / 2, 0);
    this.phone.root.rotateZ(0.5);
    const wrist = ear.clone().addScaledVector(right, -0.055).addScaledVector(ahead, 0.02);
    wrist.y -= 0.115;
    pose.reach("Left", wrist, right.clone().multiplyScalar(-0.75).setY(-0.65).normalize(), 1);
    pose.aimHand("Left", { fingers: ahead.clone().multiplyScalar(-0.35).setY(0.93), palm: right }, 1);
    pose.curlFingers("Left", 0.35, 1);
  }
}
