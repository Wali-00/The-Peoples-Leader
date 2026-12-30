import type * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import type { CampFire } from "../../world/props/CampFire";
import type { Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import type { Other } from "./FilmScene";
import { TalkScene } from "./TalkScene";
import { eyesOf } from "./body";

/** A film in which friends sit round a camp fire. */
export abstract class FireTalk extends TalkScene {
  protected readonly fire: CampFire;

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    fire: CampFire,
    others: Other[],
  ) {
    super(game, hero, screen, mark, letter, folk, others);
    this.fire = fire;
  }

  /** He sits on one of the four trunks. */
  protected sits(who: Character, seat: number, moment: number): void {
    const { at, turn } = this.fire.seat(seat);
    this.put(who, [at.x, at.z], turn);
    who.play("sit", 0);
    who.setAnimationTime(moment);
    this.lies(who);
  }

  /** The face of somebody who sits, past the one he looks at and over the fire. */
  protected closeUp(who: Character, other: Character, seconds: number): void {
    const eyes = eyesOf(who);
    const way = this.fire.root.position.clone().sub(who.root.position).setY(0).normalize();
    const to = other.root.position.clone().sub(who.root.position).setY(0).normalize();
    way.lerp(to, 0.45).normalize();
    const from = eyes.clone().addScaledVector(way, 1.15);
    from.y += 0.06;
    const look = eyes.clone();
    look.y -= 0.05;
    this.film.shoot(from.toArray(), from.clone().addScaledVector(way, -0.07).toArray(), look.toArray(), 31, seconds, 0.95);
  }
}
