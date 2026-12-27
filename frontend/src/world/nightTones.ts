import * as THREE from "three";

/** By these colours the light that was worked out for the day is multiplied. */
export const DAY = new THREE.Color(1, 1, 1);
/** Walls and verandas under the moon. */
export const NIGHT_OUT = new THREE.Color(0.06, 0.085, 0.15);
/** A room where nobody is awake. */
export const DARK_IN = new THREE.Color(0.03, 0.04, 0.066);
/** A room with a bulb, and one with a tube light. */
export const BULB_IN = new THREE.Color(0.95, 0.66, 0.34);
export const TUBE_IN = new THREE.Color(0.72, 0.74, 0.76);
