import type * as THREE from "three";
import { type Story, until } from "../story";
import { SpeechPart } from "./SpeechPart";

/** Mission প, the last film of the game: one night takes his three friends, and one morning Shanto himself. */
export class EndingScene extends SpeechPart {
  readonly name = "ending";

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 14;
    return near && this.marker.shown ? "কাল সকালে গ্রামের সবার সামনে তোমার ভাষণ" : null;
  }

  protected *visit(): Story {
    yield* this.open();
    yield* until(() => this.crew.loaded);
    yield* this.seized();
    yield* this.raju();
    yield* this.betrayal();
    yield* this.speech();
    yield* this.close([-3.6, 49.4], 0);
  }

  /** The story is over: the screen tells the rest. */
  protected override goOn(): void {
    super.goOn();
    this.screen.set({ ending: true });
  }
}
