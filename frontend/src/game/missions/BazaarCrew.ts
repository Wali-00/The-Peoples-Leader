import * as THREE from "three";
import { NAMES } from "../../cinematic/script";
import type { Game } from "../../engine/Game";
import { away } from "../../engine/Collision";
import { Character } from "../../entities/Character";
import { Enemy } from "../../entities/Enemy";
import type { ValopurWorld } from "../../world/valopur/ValopurWorld";
import { GOONS } from "../openingFight";
import { NORTH, SOUTH } from "../villagers";
import { Crew, type Dye, type Place, type Rough } from "./Crew";
import { eyesOf } from "./body";

/** Kalu and the men he brings. The last one stays at home if the whole bazaar is against them. */
const MEN: Rough[] = [
  {
    options: { ...GOONS.goon2, prop: undefined, maxHealth: 65, death: "backward" },
    temper: { strength: 1.1, pause: [3, 2.5], kicks: 0.14, blocks: 0.18 },
    dye: {},
  },
  {
    options: { model: "goon7", height: 1.78, maxHealth: 50, death: "forward" },
    temper: { strength: 1, pause: [3.1, 2.6], kicks: 0.08, blocks: 0.12 },
    dye: { shirt: "#5c6470" },
  },
  {
    options: { model: "goon9", height: 1.72, maxHealth: 45, death: "headshot" },
    temper: { strength: 1, pause: [3.2, 2.6], kicks: 0.04, blocks: 0.1 },
    dye: {},
  },
  {
    options: { model: "goon8", height: 1.75, maxHealth: 40, death: "front" },
    temper: { strength: 0.95, pause: [3.3, 2.7], kicks: 0.03, blocks: 0.1 },
    dye: { shirt: "#8a5a3c" },
  },
];

const PEOPLE = {
  druggist: { model: "druggist", name: NAMES.druggist, height: 1.7 },
  fruiterer: { model: "fruiterer", name: NAMES.fruiterer, height: 1.64 },
  ironman: { model: "ironman", name: NAMES.ironman, height: 1.76 },
  raju: { model: "goon6", name: NAMES.goon6, height: 1.83 },
  sardar: { model: "goon1", name: NAMES.goon1, height: 1.79 },
} as const;
type Name = keyof typeof PEOPLE;

const DYES: Partial<Record<Name, Dye>> = {
  fruiterer: { shirt: "#8f9a86", panjabi: "#8f9a86" },
  ironman: { shirt: "#8ba0b4" },
  // he wears other clothes now than at the camp fire
  raju: { shirt: "#8fa0b2" },
};

/** The three shopkeepers in front of their shops, and all together in front of the medicines. */
export const AT_SHOP = {
  druggist: [31.4, 3.1, SOUTH],
  fruiterer: [22.4, 13.0, NORTH],
  ironman: [28.8, 12.5, NORTH],
} satisfies Record<string, Place>;
export const TOGETHER = {
  druggist: [30.45, 3.45, 0.45],
  ironman: [31.45, 3.1, 0],
  fruiterer: [32.4, 3.45, -0.45],
} satisfies Record<string, Place>;

/** So near Shanto has to come before a shopkeeper looks at him. */
const GLANCE = 4.5;

/** Everybody whom only mission ঙ brings to the bazaar. */
export class BazaarCrew extends Crew {
  readonly druggist = new Character(PEOPLE.druggist);
  readonly fruiterer = new Character(PEOPLE.fruiterer);
  readonly ironman = new Character(PEOPLE.ironman);
  /** Raju was one of the four at the camp fire. */
  readonly raju = new Character(PEOPLE.raju);
  /** মতি সর্দার himself. */
  readonly sardar = new Character(PEOPLE.sardar);
  readonly everyMan: Enemy[] = MEN.map(({ options }) => new Enemy(options));
  /** All shopkeepers stand together: then fewer men dare to come. */
  united = false;
  /** Who has to be there as soon as everybody is loaded. */
  private wanted: () => void = () => {};
  private readonly interest = new Map<Character, number>();

  constructor(game: Game, world: ValopurWorld) {
    super(game, world);
  }

  protected get people(): Character[] {
    return [...this.keepers, this.raju, this.sardar, ...this.everyMan];
  }

  get keepers(): Character[] {
    return [this.druggist, this.fruiterer, this.ironman];
  }

  get kalu(): Enemy {
    return this.everyMan[0];
  }

  /** Those who come this time. */
  get men(): Enemy[] {
    return this.everyMan.slice(0, this.united ? 3 : 4);
  }

  protected bringAll(): Promise<void>[] {
    const { druggist, fruiterer, ironman, raju, sardar } = this;
    const folk = Object.entries({ druggist, fruiterer, ironman, raju, sardar });
    return [
      ...folk.map(([name, who]) => this.bring(who, ["walk", "hit_stomach"], DYES[name as Name])),
      ...this.everyMan.map(async (man, i) => {
        await this.bring(man, ["kick", "push"], MEN[i].dye);
        man.nature = MEN[i].temper;
      }),
    ];
  }

  protected arrived(): void {
    this.wanted();
  }

  /** Only these are in the bazaar, at these places. */
  arrange(places: [Character, Place][]): void {
    this.wanted = () => {
      this.here.clear();
      for (const [who, place] of places) this.show(who, place);
      this.hideFar();
    };
    if (this.ready) this.wanted();
  }

  /** Somebody more comes; call it only when nobody sees that place. */
  show(who: Character, place: Place): void {
    this.here.add(who);
    if (who instanceof Enemy) {
      who.reset();
      who.setOrders("film");
    }
    this.stand(who, place);
  }

  leave(...who: Character[]): void {
    for (const one of who) this.here.delete(one);
    this.hideFar();
  }

  /** Moves a point away from the shopkeepers. */
  pushOut(at: THREE.Vector3, room: number): void {
    for (const who of this.keepers)
      if (this.here.has(who)) away(at, who.root.position.x, who.root.position.z, room);
  }

  /** Shopkeepers look up when Shanto comes. */
  finish(dt: number, hero: Character): void {
    const face = eyesOf(hero);
    for (const who of this.keepers) {
      if (who.resting) continue;
      const { position, rotation } = who.root;
      const [dx, dz] = [face.x - position.x, face.z - position.z];
      const inView = Math.cos(Math.atan2(dx, dz) - rotation.y) > 0.1;
      const wants = inView && Math.hypot(dx, dz) < GLANCE ? 0.8 : 0;
      const now = THREE.MathUtils.damp(this.interest.get(who) ?? 0, wants, 3, dt);
      this.interest.set(who, now);
      if (now > 0.01) who.pose.lookAt(face, rotation.y, now);
    }
  }
}
