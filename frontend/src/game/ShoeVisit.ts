import * as THREE from "three";
import { FittingVisit } from "./FittingVisit";

/** The visit to "জয়নাল সু স্টোর": sandals, shoes and sneakers. */
export class ShoeVisit extends FittingVisit {
  readonly name = "shoes";
  // near the floor: one looks at his feet
  protected readonly shot = {
    eye: new THREE.Vector3(0.1, 0.92, -0.35),
    lens: 35,
    aim: 0.36,
    aside: 0.2,
  };
  protected readonly help = {
    inside: "লাল চিহ্নে গিয়ে দাঁড়াও, নতুন জুতা কেনা যাবে",
    outside: "জয়নাল সু স্টোর। মাঝের দরজা দিয়ে ভেতরে ঢোকো",
  };
}
