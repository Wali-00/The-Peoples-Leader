import * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import type { Cycling } from "../Cycling";
import type { Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { type Story, until } from "../story";
import { CallScene } from "./CallScene";
import { MEETINGS } from "./suspects";
import type { TraitorCrew } from "./TraitorCrew";
import type { Suspect } from "./trap";

/** Mission ট, second step: Shanto asks one of the three; there are three of these short films. */
export class AskScene extends CallScene {
  readonly name = "ask";
  private readonly crew: TraitorCrew;
  private readonly wanted: () => boolean;
  private readonly onAsked: () => void;

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    letter: string,
    folk: Townsfolk,
    cycling: Cycling,
    who: Suspect,
    body: Character,
    crew: TraitorCrew,
    /** He has not been asked yet. */
    wanted: () => boolean,
    onAsked: () => void,
  ) {
    const { at, call } = MEETINGS[who];
    const mark = new THREE.Vector3(at[0], game.groundAt(...at), at[1]);
    super(game, hero, screen, mark, letter, folk, cycling, body, call);
    this.crew = crew;
    this.wanted = wanted;
    this.onAsked = onAsked;
  }

  override get called(): boolean {
    return this.wanted();
  }

  protected override *visit(): Story {
    yield* until(() => this.crew.loaded);
    yield* super.visit();
  }

  protected override goOn(): void {
    this.onAsked();
  }
}
