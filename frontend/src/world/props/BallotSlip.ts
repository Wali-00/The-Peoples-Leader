import * as THREE from "three";
import { HeldThing } from "./HeldSheet";

/** Metres: it is folded twice. */
const LONG = 0.12;
const WIDE = 0.075;
const THICK = 0.004;

/** A folded ballot on its way into the box. */
export class BallotSlip extends HeldThing {
  constructor() {
    super(LONG);
    const paper = new THREE.Mesh(
      new THREE.BoxGeometry(LONG, THICK, WIDE),
      new THREE.MeshStandardMaterial({ color: "#f4f0e4", roughness: 0.9 }),
    );
    paper.position.set(LONG / 2, THICK / 2, 0);
    paper.castShadow = true;
    this.root.add(paper);
    this.root.visible = false;
  }

  get thick(): number {
    return THICK;
  }
}
