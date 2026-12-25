import * as THREE from "three";
import { FittingVisit } from "./FittingVisit";

/** The visit to "আশা বস্ত্রালয়": panjabis, shirts, genjis, trousers and lungis. */
export class ClothVisit extends FittingVisit {
  readonly name = "cloth";
  // the camera stands in the doorway
  protected readonly shot = {
    eye: new THREE.Vector3(0.12, 1.3, 0.35),
    lens: 47,
    aim: 1.02,
    aside: 0.3,
  };
  protected readonly help = {
    inside: "লাল চিহ্নে গিয়ে দাঁড়াও, নতুন জামা-কাপড় কেনা যাবে",
    outside: "আশা বস্ত্রালয়। মাঝের দরজা দিয়ে ভেতরে ঢোকো",
  };

  override dispose(): void {
    super.dispose();
    this.clothes.dispose();
  }
}
