import * as THREE from "three";
import { Kit, type Look } from "../bazaar/Kit";
import type { Building } from "./Building";
import { type BuildingName, SITES } from "./places";
import type { Lamps } from "./structures";

/** The light of a bare bulb on a veranda. */
const WARM = new THREE.Color("#ffc27a");
const BULB = new THREE.SphereGeometry(0.034, 10, 7);
/** About so many metres between two bulbs. */
const APART = 0.85;
/** From the edge of the roof down to the socket, and to the middle of the glass. */
const SOCKET = 0.07;
const GLASS = 0.105;

/**
 * The underside of the edge of the roof, over the front of each house: from x to x, its
 * height and its z, measured in the model.
 */
const EAVES: Partial<Record<BuildingName, [x0: number, x1: number, y: number, z: number]>> = {
  mosque: [-4.7, 4.7, 4.15, 5.42],
  temple: [-2.15, 2.15, 3.13, 6.58],
  health: [-11.95, 11.95, 3.4, 8.69],
  home: [-4.95, 4.95, 2.72, 3.61],
  mitu: [-5, 0.83, 2.53, 3.56],
  dalan: [-5.26, 5.26, 3.57, 3.53],
  hut: [-3.15, 3.15, 2.5, 3.02],
  mud: [-3.2, 3.2, 2.49, 2.92],
};

/**
 * Where somebody is awake, a string of bulbs hangs under the edge of the roof, as at the
 * shops of the bazaar. They shine into the yard.
 */
export function lightHouses(
  buildings: Building[],
  surfaces: Record<Look, THREE.Material>,
  { rows, bulbs }: Lamps,
): void {
  const lamps: Lamps["rows"][number]["lamps"] = [];
  buildings.forEach(({ root, bulbs: tubes }, i) => {
    const { model, awake } = SITES[i];
    if (!awake) return;
    // some houses also have a tube on the wall of the veranda
    for (const { at, indoors } of tubes) {
      if (indoors) continue;
      lamps.push({ at, light: WARM.clone().multiplyScalar(5.5), range: 8 });
      bulbs.push({ at, color: WARM, size: 2.2 });
    }
    const eaves = EAVES[model];
    if (!eaves) return;
    const [x0, x1, y, z] = eaves;
    const kit = new Kit();
    const count = Math.round((x1 - x0) / APART) + 1;
    const cable: [number, number, number][] = [];
    for (let k = 0; k < count; k++) {
      const x = x0 + ((x1 - x0) * k) / (count - 1);
      // no two of them hang at quite the same height
      const low = y - Math.sin((k + 0.5) * 1.7) * 0.015;
      const glass: [number, number, number] = [x, low - GLASS, z];
      cable.push([x, y - 0.01, z]);
      kit.bar("paint", [x, low - SOCKET, z], [x, y + 0.03, z], 0.013, "#1d1a18", 6);
      kit.add("glow", BULB, { at: glass, color: WARM });
      bulbs.push({ at: root.localToWorld(new THREE.Vector3(...glass)), color: WARM, size: 1.6 });
    }
    kit.tube("paint", cable, 0.006, "#141210", 4);
    root.add(kit.build(surfaces));
    // two lamps give the light of the whole string
    for (const part of [0.25, 0.75])
      lamps.push({
        at: root.localToWorld(new THREE.Vector3(x0 + (x1 - x0) * part, y - 0.16, z)),
        light: WARM.clone().multiplyScalar(count * 0.6),
        range: 8,
      });
  });
  rows.push({ lamps, screens: [] });
}
