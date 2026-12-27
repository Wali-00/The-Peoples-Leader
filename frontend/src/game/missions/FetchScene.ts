import type * as THREE from "three";
import { ShopVisit } from "../ShopVisit";
import type { Story } from "../story";

/** The red signal in the lane where Mitu waits for him: there he stops with his bicycle. */
export class FetchScene extends ShopVisit {
  readonly name = "fetch";

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 5;
    return near && this.marker.shown ? "মিতু সাইকেলে যাবে। তোমার সাইকেল নিয়ে এসো" : null;
  }

  /** Nothing begins here: she gets on when the player calls her. */
  protected override starts(): boolean {
    return false;
  }

  protected *visit(): Story {
    // see starts()
  }

  turnCamera(): void {
    // he keeps the usual camera
  }

  finish(): void {
    // nothing moves here
  }
}
