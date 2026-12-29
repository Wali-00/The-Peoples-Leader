import * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Mood } from "../../entities/Face";
import type { Player } from "../../entities/Player";
import type { Point } from "../../world/valopur/plan";
import type { BazaarScene, Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { wayTo } from "../steer";
import { type Story, until, wait } from "../story";
import type { Line } from "./Film";
import { TalkScene } from "./TalkScene";
import { SAYS } from "./bazaarLines";

/** Something in a talk: who says it, and how both look meanwhile. */
type Part = [who: "keeper" | "shanto", line: Line, speaks: Mood, listens: Mood];

/** A talk with one shopkeeper: where both stand, and what they say. */
export interface Talk {
  name: BazaarScene;
  /** Words of help for somebody who comes near. */
  hint: string;
  keeper: { at: Point; turned: number };
  from: Point;
  hero: Point;
  /** The camera looks from the west (-1) or from the east (1). */
  side: 1 | -1;
  parts: Part[];
  /** He looks round before he says this: perhaps somebody listens. */
  secret?: Line;
}

export const TALKS = {
  tea: {
    name: "teaman",
    hint: "মায়ের দোয়া চা ঘর। চাচা কিছু বলতে চায়, লাল চিহ্নের কাছে যাও",
    keeper: { at: [27.35, 3.3], turned: 0 },
    from: [25.5, 6.1],
    hero: [27.3, 4.55],
    side: 1,
    parts: [
      ["keeper", SAYS.sit, "happy", "happy"],
      ["shanto", SAYS.dry, "worried", "worried"],
      ["keeper", SAYS.hush, "worried", "angry"],
      ["shanto", SAYS.others, "doubtful", "worried"],
      ["keeper", SAYS.all, "sad", "angry"],
    ],
    secret: SAYS.hush,
  },
  druggist: {
    name: "druggist",
    hint: "ওষুধের দোকান। লাল চিহ্নের কাছে যাও",
    keeper: { at: [31.4, 3.1], turned: 0 },
    from: [29.4, 5.7],
    hero: [31.4, 4.35],
    side: 1,
    parts: [
      ["keeper", SAYS.empty, "sad", "worried"],
      ["shanto", SAYS.nobody, "angry", "sad"],
      ["keeper", SAYS.first, "worried", "angry"],
    ],
  },
  fruiterer: {
    name: "fruiterer",
    hint: "ফলের দোকান। লাল চিহ্নের কাছে যাও",
    keeper: { at: [22.4, 13.0], turned: Math.PI },
    from: [20.4, 10.4],
    hero: [22.4, 11.75],
    side: 1,
    parts: [
      ["shanto", SAYS.you, "calm", "worried"],
      ["keeper", SAYS.quiet, "worried", "surprised"],
      ["keeper", SAYS.street, "sad", "angry"],
      ["shanto", SAYS.fear, "calm", "worried"],
    ],
    secret: SAYS.quiet,
  },
  ironman: {
    name: "ironman",
    hint: "লোহার দোকান। লাল চিহ্নের কাছে যাও",
    keeper: { at: [28.8, 12.5], turned: Math.PI },
    from: [26.8, 10],
    hero: [28.8, 11.25],
    side: 1,
    parts: [
      ["shanto", SAYS.yours, "calm", "angry"],
      ["keeper", SAYS.beat, "angry", "surprised"],
      ["keeper", SAYS.alone, "angry", "worried"],
      ["shanto", SAYS.promise, "calm", "doubtful"],
    ],
  },
} satisfies Record<string, Talk>;

/** Mission ঙ, first steps: Shanto listens to a shopkeeper who has to pay every week. */
export class KeeperScene extends TalkScene {
  readonly name: BazaarScene;
  private readonly keeper: Character;
  private readonly talk: Talk;
  private readonly ready: () => Promise<void>;

  /** stranger = only the mission has brought him; ready = everybody has been loaded. */
  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    keeper: Character,
    stranger: boolean,
    talk: Talk,
    ready: () => Promise<void>,
  ) {
    super(game, hero, screen, mark, letter, folk, [{ body: keeper, seated: false, stranger }]);
    this.name = talk.name;
    this.keeper = keeper;
    this.talk = talk;
    this.ready = ready;
    this.axis.set(talk.side, 0, 0);
    this.stage.room = 3.2;
  }

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 7;
    return near && this.marker.shown ? this.talk.hint : null;
  }

  protected *visit(): Story {
    const { hero, keeper, screen, talk } = this;
    yield* this.open();
    let here = false;
    void this.ready().finally(() => {
      here = true;
    });
    yield* until(() => here);
    this.put(keeper, talk.keeper.at, talk.keeper.turned);
    this.put(hero, talk.from, wayTo(this.on(talk.from), this.on(talk.hero)));
    this.look(hero, keeper);
    this.look(keeper, hero);
    this.feel("calm", hero);
    this.feel(talk.parts[0][0] === "keeper" ? talk.parts[0][2] : talk.parts[0][3], keeper);

    // he comes across from the road; the camera stands beside it, where nothing drives
    const [x, z] = talk.hero;
    const [kx, kz] = talk.keeper.at;
    const road = Math.sign(z - kz);
    this.film.shoot(
      [x + talk.side * 3.1, 1.75, z + road * 0.8],
      [x + talk.side * 2.85, 1.7, z + road * 0.7],
      [kx + (x - kx) / 2 - talk.side * 0.3, 1.2, (z + kz) / 2],
      44,
      4,
    );
    this.send(hero, talk.hero);
    yield* wait(0.3);
    screen.set({ black: false });
    yield* until(() => !this.walks(hero));
    this.face(hero, keeper);
    this.face(keeper, hero);
    yield* wait(0.35);

    for (const [who, line, speaks, listens] of talk.parts) {
      const [one, other] = who === "keeper" ? [keeper, hero] : [hero, keeper];
      this.feel(listens, other);
      if (line === talk.secret) yield* this.lookRound(one, other);
      yield* this.tell(one, other, line, speaks);
    }
    yield* wait(0.35);
    yield* this.close(talk.hero, wayTo(this.on(talk.keeper.at), this.on(talk.hero)));
  }

  /** Does anybody hear it? */
  private *lookRound(who: Character, other: Character): Story {
    this.portrait(who, other, 5);
    this.feel("worried", who);
    const { x, z } = who.root.position;
    this.look(who, new THREE.Vector3(x - 6, 1.5, z + Math.cos(who.root.rotation.y) * 4));
    yield* wait(0.85);
    this.look(who, other);
    yield* wait(0.3);
  }
}
