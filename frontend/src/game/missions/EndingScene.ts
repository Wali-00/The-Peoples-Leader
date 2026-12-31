import type * as THREE from "three";
import { AudioManager } from "../../audio/AudioManager";
import { type Story, until } from "../story";
import { AfterPart } from "./AfterPart";

/** Mission প, the last film of the game: forty days that take his friends, and Shanto himself. */
export class EndingScene extends AfterPart {
  readonly name = "ending";

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 14;
    return near && this.marker.shown ? "নির্বাচনের কাজ শেষ। আজ একটু জিরিয়ে নাও" : null;
  }

  protected *visit(): Story {
    yield* this.open();
    void AudioManager.get().song.load();
    yield* until(() => this.crew.loaded);
    yield* this.seized();
    yield* this.search();
    yield* this.raju();
    yield* this.janaza();
    yield* this.betrayal();
    yield* this.grave();
    yield* this.speech();
    yield* this.hears();
    yield* this.raid();
    yield* this.farewell();
    yield* this.close([-3.6, 49.4], 0);
  }

  /** The story is over: the screen tells the rest. */
  protected override goOn(): void {
    super.goOn();
    this.screen.set({ ending: true });
  }
}
