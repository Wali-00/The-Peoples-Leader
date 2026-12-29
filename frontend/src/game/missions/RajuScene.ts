import type * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Player } from "../../entities/Player";
import type { Point } from "../../world/valopur/plan";
import type { Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { useMissions } from "../missionStore";
import { type Story, until, wait } from "../story";
import type { BazaarCrew } from "./BazaarCrew";
import { TalkScene } from "./TalkScene";
import { SAYS } from "./bazaarLines";

const WEST = -Math.PI / 2;
const HERO_FROM: Point = [19.6, 11.9];
const HERO: Point = [17.4, 12.3];
/** Raju comes out of the lane behind the shops. */
const RAJU_FROM: Point = [16.7, 17.6];
const RAJU: Point = [16.9, 13.45];

/** Mission ঙ: Raju has become a good man. He warns Shanto, and Shanto has to decide. */
export class RajuScene extends TalkScene {
  readonly name = "raju";
  private readonly crew: BazaarCrew;
  private answered: number | null = null;

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    crew: BazaarCrew,
  ) {
    super(game, hero, screen, mark, letter, folk, [{ body: crew.raju, seated: false, stranger: true }]);
    this.crew = crew;
    this.axis.set(-1, 0, 0);
    this.stage.at.set(17, 0, 14);
    this.stage.room = 4;
  }

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 8;
    return near && this.marker.shown ? "গলিতে কেউ তোমাকে খুঁজছে। লাল চিহ্নের কাছে যাও" : null;
  }

  override answer(i: number): void {
    if (this.screen.view.part === "menu") this.answered = i;
  }

  protected *visit(): Story {
    const { hero, film, screen, crew } = this;
    const { raju } = crew;
    yield* this.open();
    crew.show(raju, [...RAJU_FROM, Math.PI]);
    this.put(raju, RAJU_FROM, Math.PI);
    this.put(hero, HERO_FROM, WEST);
    this.look(raju, hero);
    this.feel("worried", raju);
    this.feel("calm", hero);

    // somebody calls him
    film.shoot([14.9, 1.75, 9.9], [15.0, 1.72, 10.1], [17.6, 1.25, 13.6], 46, 6);
    this.send(hero, HERO);
    yield* wait(0.3);
    screen.set({ black: false });
    yield* wait(0.5);
    this.send(raju, RAJU);
    film.speak(raju, SAYS.wait);
    yield* wait(1.1);
    this.look(hero, raju);
    this.feel("surprised", hero);
    yield* until(() => !this.walks(hero));
    this.face(hero, raju);
    yield* wait(Math.max(0, SAYS.wait.length - 2.9));
    film.silence();
    yield* until(() => !this.walks(raju));
    this.face(raju, hero);
    yield* wait(0.2);

    yield* this.tell(hero, raju, SAYS.clean, "curious");
    this.feel("happy", hero);
    yield* this.tell(raju, hero, SAYS.better, "happy");
    this.feel("angry", hero);
    yield* this.tell(raju, hero, SAYS.today, "worried");

    // what now?
    this.portrait(hero, raju, 30);
    this.feel("doubtful", hero);
    this.answered = null;
    screen.set({
      part: "menu",
      answers: [SAYS.unite, SAYS.single].map(({ text }) => ({ text, used: false })),
    });
    yield* until(() => this.answered !== null);
    screen.set({ part: "busy", answers: null });
    const united = this.answered === 0;
    useMissions.getState().decide(united);
    this.feel(united ? "happy" : "worried", raju);
    yield* this.tell(hero, raju, united ? SAYS.unite : SAYS.single, united ? "calm" : "angry");
    this.pair(raju, hero, 2.4, 38);
    yield* wait(0.25);
    this.feel("happy", raju, hero);
    yield* film.say(raju, SAYS.with);
    yield* wait(0.35);
    yield* this.close(HERO, Math.PI);
  }
}
