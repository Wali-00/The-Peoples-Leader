import * as THREE from "three";
import { type Obstacle, away } from "../../engine/Collision";
import { freeMemory } from "../../engine/freeMemory";
import type { Character } from "../../entities/Character";
import { Kit, type Look } from "../bazaar/Kit";
import { outline } from "./outline";

/** The ropes go round so far under the shoulders, and rise a little to one side. */
const TURNS = [-0.23, -0.18, -0.13];
const TILT = 0.03;
const THICK = 0.007;
/** Behind his back the ropes also hold the chair. */
const BACK = { x: 0.2, z: -0.215 };
/** The hips of somebody who sits here are so far behind the middle of the seat. */
const HIPS = 0.06;
/** So many strands of jute one sees on one metre. */
const STRANDS = 85;
/** The knees of the one who sits here. */
const KNEES = { ahead: 0.45, wide: 0.25 };

/** A wooden chair to which somebody is tied. The origin is on the ground under its seat; it looks to +Z. */
export class TiedChair implements Obstacle {
  readonly root = new THREE.Group();
  readonly place = this.root;
  readonly boxes: THREE.Box3[] = [];
  private readonly ropes: THREE.Mesh<THREE.BufferGeometry, THREE.Material>[];

  constructor(surfaces: Record<Look, THREE.Material>) {
    const kit = new Kit();
    const color = "#6b4425";
    kit.box("wood", [0.46, 0.04, 0.44], [0, 0.44, 0], color);
    for (const s of [-1, 1]) {
      kit.box("wood", [0.045, 0.44, 0.045], [s * 0.2, 0.22, 0.19], color);
      kit.box("wood", [0.045, 1, 0.045], [s * 0.2, 0.5, -0.2], color);
    }
    for (const h of [0.62, 0.76, 0.93]) kit.box("wood", [0.4, 0.07, 0.022], [0, h, -0.2], color);
    this.root.add(kit.build(surfaces));
    const map = twisted();
    const jute = new THREE.MeshStandardMaterial({ color: "#8d7044", roughness: 1, map, bumpMap: map, bumpScale: 1.6 });
    this.ropes = TURNS.map(() => new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(new THREE.BufferGeometry(), jute));
    this.root.add(...this.ropes);
    this.root.traverse((o) => {
      o.castShadow = true;
    });
    this.root.visible = false;
  }

  stand(x: number, y: number, z: number, turned: number): void {
    this.root.position.set(x, y, z);
    this.root.rotation.y = turned;
    this.root.updateMatrixWorld(true);
  }

  /** After the animations: ropes round him as he sits there, and round the back of the chair. */
  tie(who: Character): void {
    const { root, ropes } = this;
    who.root.updateMatrixWorld(true);
    // his back against the back of the chair
    const hips = who.pose.worldPosition("Hips", new THREE.Vector3());
    const turned = root.rotation.y;
    root.position.x = hips.x + Math.sin(turned) * HIPS;
    root.position.z = hips.z + Math.cos(turned) * HIPS;
    root.updateMatrixWorld(true);
    const shoulders = who.pose.worldPosition("LeftArm", new THREE.Vector3()).y - root.position.y;
    ropes.forEach((rope, i) => {
      const high = shoulders + TURNS[i];
      const ring = outline(who.root, root, high, 0.022, 0.42, [
        [BACK.x, BACK.z],
        [-BACK.x, BACK.z],
      ]);
      const line = ring.map(([x, z]) => {
        const far = Math.hypot(x, z) || 1;
        const out = 1 + (THICK + 0.004) / far;
        return new THREE.Vector3(x * out, high + x * TILT * (i % 2 ? -1 : 1), z * out);
      });
      rope.geometry.dispose();
      const curve = new THREE.CatmullRomCurve3(line, true, "centripetal");
      rope.geometry = new THREE.TubeGeometry(curve, 110, THICK, 8, true);
      const { uv } = rope.geometry.attributes;
      const strands = Math.round(curve.getLength() * STRANDS);
      for (let k = 0; k < uv.count; k++) uv.setX(k, uv.getX(k) * strands);
      rope.visible = true;
    });
  }

  /** The ropes are cut. */
  loosen(): void {
    for (const rope of this.ropes) rope.visible = false;
  }

  pushOut(position: THREE.Vector3, radius: number): void {
    const { root } = this;
    if (!root.visible) return;
    const { x, z } = root.position;
    away(position, x, z, radius + 0.3);
    const turned = root.rotation.y;
    away(position, x + Math.sin(turned) * KNEES.ahead, z + Math.cos(turned) * KNEES.ahead, radius + KNEES.wide);
  }

  dispose(): void {
    freeMemory(this.root);
  }
}

/** Strands that are laid round each other: one piece of the pattern of a rope. */
function twisted(): THREE.DataTexture {
  const SIZE = 32;
  const data = new Uint8Array(SIZE * SIZE * 4);
  for (let i = 0; i < SIZE * SIZE; i++) {
    const across = ((i % SIZE) + Math.floor(i / SIZE) * 3) / SIZE;
    const strand = Math.abs(Math.sin(across * Math.PI)) ** 0.6;
    const fibre = 0.9 + 0.1 * Math.sin(i * 12.9898);
    data.fill(Math.round(255 * (0.35 + 0.65 * strand) * fibre), i * 4, i * 4 + 3);
    data[i * 4 + 3] = 255;
  }
  const map = new THREE.DataTexture(data, SIZE, SIZE);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = 8;
  map.colorSpace = THREE.SRGBColorSpace;
  map.needsUpdate = true;
  return map;
}
