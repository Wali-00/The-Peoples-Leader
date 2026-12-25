import * as THREE from "three";

/** A bench, a chair or a bed. */
export type RestPlace = {
  /** Middle of the seat or the mattress, on its upper side. */
  at: THREE.Vector3;
  /** The way somebody who sits there looks; in a bed the way his feet point. */
  turn: number;
} & (
  | {
      kind: "seat";
      /** Half the length of the bench; 0 = a chair for one. */
      half: number;
      /** Something is behind his back, so he can only look one way. */
      back: boolean;
    }
  | {
      kind: "bed";
      /** Half the width and half the length. */
      wide: number;
      long: number;
    }
);

/** A bench or a chair. Without anything behind it one can sit on both sides. */
export function bench(
  x: number,
  y: number,
  z: number,
  turn: number,
  half: number,
  back = false,
): RestPlace {
  return { kind: "seat", at: new THREE.Vector3(x, y, z), turn, half, back };
}

/** The same place after the thing it belongs to has been moved and turned (around y only). */
export function moved(place: RestPlace, by: THREE.Matrix4): RestPlace {
  const way = new THREE.Vector3(Math.sin(place.turn), 0, Math.cos(place.turn));
  way.transformDirection(by);
  return {
    ...place,
    at: place.at.clone().applyMatrix4(by),
    turn: Math.atan2(way.x, way.z),
  };
}
