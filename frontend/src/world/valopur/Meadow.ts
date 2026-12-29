import * as THREE from "three";
import { TREAD, treading } from "../tread";
import { WIND, feelWind } from "../wind";
import { noise, seededRandom } from "../layout";
import type { LandPaint } from "./LandPaint";
import { ROAD_Z, landHeight } from "./plan";
import { sunThrough } from "../sunThrough";

/** Side of one square of grass, in metres. */
const CELL = 7;
/** Tufts in a square. */
const TUFTS = 980;
/** Blades in a tuft. */
const BLADES = 8;
/** So little shade already means a floor: the salon paints its own shadow. */
const ROOF = 0.01;

/** One square of grass. It is planted anew whenever it moves to another place. */
interface Square {
  mesh: THREE.InstancedMesh;
  /** Which square of the village it covers now. */
  at: string;
  /** How many tufts found room there. */
  grown: number;
}

/**
 * Real blades of grass round the eye. Only as many squares exist as can be seen; when
 * the hero walks, those behind him are planted again in front of him, one at a time.
 */
export class Meadow {
  readonly root = new THREE.Group();
  private readonly paint: LandPaint;
  private readonly reach = { value: 0 };
  private squares: Square[] = [];
  private readonly blades = tuft();
  private readonly material: THREE.MeshLambertMaterial;
  private readonly spots: [x: number, z: number, turn: number, size: number, hue: number][];

  constructor(paint: LandPaint) {
    this.paint = paint;
    this.material = bladeMaterial(this.reach);
    const r = seededRandom(41);
    // all squares use the same places, the ground decides what really grows
    this.spots = Array.from({ length: TUFTS }, () => [
      r() * CELL,
      r() * CELL,
      r() * Math.PI * 2,
      r(),
      r(),
    ]);
  }

  /** reach = metres of grass round the eye; 0 = none. */
  setReach(reach: number): void {
    this.reach.value = reach;
    const side = reach > 0 ? Math.ceil((reach * 2) / CELL) + 1 : 0;
    const wanted = side * side;
    for (const { mesh } of this.squares.splice(wanted)) {
      mesh.removeFromParent();
      mesh.dispose();
    }
    while (this.squares.length < wanted) {
      const mesh = new THREE.InstancedMesh(this.blades, this.material, TUFTS);
      mesh.setColorAt(0, new THREE.Color());
      mesh.receiveShadow = true;
      mesh.visible = false;
      this.root.add(mesh);
      this.squares.push({ mesh, at: "", grown: 0 });
    }
    for (const square of this.squares) {
      square.at = "";
      square.mesh.visible = false;
    }
  }

  /** most = squares that may be planted now; each costs about a millisecond. */
  update(eye: THREE.Vector3, most = 1): void {
    const reach = this.reach.value;
    if (reach === 0) return;
    const wanted = new Map<string, [number, number, number]>();
    const from = (v: number) => Math.floor((v - reach) / CELL);
    const to = (v: number) => Math.floor((v + reach) / CELL);
    for (let i = from(eye.x); i <= to(eye.x); i++)
      for (let k = from(eye.z); k <= to(eye.z); k++) {
        const x = Math.max(Math.abs((i + 0.5) * CELL - eye.x) - CELL / 2, 0);
        const z = Math.max(Math.abs((k + 0.5) * CELL - eye.z) - CELL / 2, 0);
        const away = Math.hypot(x, z);
        if (away < reach) wanted.set(`${i},${k}`, [i, k, away]);
      }
    const idle: Square[] = [];
    for (const square of this.squares) {
      const place = wanted.get(square.at);
      if (!place) {
        idle.push(square);
        continue;
      }
      // far away fewer tufts are enough
      square.mesh.count = Math.ceil(square.grown * (1 - 0.6 * (place[2] / reach)));
      wanted.delete(square.at);
    }
    // the nearest bare place first
    const bare = [...wanted].sort((a, b) => a[1][2] - b[1][2]).slice(0, most);
    for (const [name, [i, k]] of bare) {
      const square = idle.pop();
      if (!square) break;
      square.at = name;
      square.grown = this.plant(square.mesh, i * CELL, k * CELL);
    }
  }

  /** Returns how many tufts grow there. */
  private plant(mesh: THREE.InstancedMesh, x0: number, z0: number): number {
    let count = 0;
    const places = mesh.instanceMatrix.array;
    const colors = mesh.instanceColor!.array;
    for (const [dx, dz, turn, size, hue] of this.spots) {
      const x = x0 + dx;
      const z = z0 + dz;
      const { earth, field, roof } = this.paint.at(x, z);
      if (field > 0.2 || roof > ROOF) continue;
      const road = Math.abs(z - ROAD_Z);
      // fewer and shorter where people walk
      const trodden = Math.max(earth * 2.4, THREE.MathUtils.smoothstep(9.8, 7.2, road));
      if (trodden > 0.15 + size * 0.8) continue;
      const y = landHeight(x, z);
      if (y < -0.16) continue;
      const lush = noise(x * 0.11 + 5, z * 0.11);
      const high = (0.07 + lush * 0.12 + size * 0.07) * (1 - 0.5 * Math.min(1, trodden));
      const wide = 0.75 + size * 0.5;
      const c = Math.cos(turn) * wide;
      const s = Math.sin(turn) * wide;
      places.set([c, 0, -s, 0, 0, high, 0, 0, s, 0, c, 0, x, y - 0.01, z, 1], count * 16);
      const dry = Math.max(0, noise(x * 0.09, z * 0.09 + 3) - 0.45) + hue * 0.25;
      colors.set([0.62 + dry * 0.75, 0.86 + dry * 0.12, 0.34 + dry * 0.12], count * 3);
      count++;
    }
    mesh.count = count;
    mesh.visible = count > 0;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor!.needsUpdate = true;
    mesh.boundingSphere ??= new THREE.Sphere();
    mesh.boundingSphere.center.set(x0 + CELL / 2, 0, z0 + CELL / 2);
    mesh.boundingSphere.radius = CELL * 0.75;
    return count;
  }

  dispose(): void {
    for (const { mesh } of this.squares) mesh.dispose();
    this.blades.dispose();
    this.material.dispose();
  }
}

/** Some bent blades that grow out of nearly one point. Height 1. */
function tuft(): THREE.BufferGeometry {
  const r = seededRandom(8);
  const position: number[] = [];
  const normal: number[] = [];
  for (let i = 0; i < BLADES; i++) {
    const a = (i / BLADES) * Math.PI * 2 + r();
    const [x, z] = [Math.cos(a), Math.sin(a)];
    const foot = 0.01 + r() * 0.13;
    const lean = 0.03 + r() * 0.09;
    const tall = 0.55 + r() * 0.45;
    const half = 0.0055 + r() * 0.0035;
    const at = (t: number, side: number) => [
      x * (foot + lean * t * t) - z * half * side,
      tall * t * (1 - 0.12 * t),
      z * (foot + lean * t * t) + x * half * side,
    ];
    const [a0, b0] = [at(0, -1), at(0, 1)];
    const [a1, b1] = [at(0.55, -0.75), at(0.55, 0.75)];
    position.push(...a0, ...b0, ...b1, ...a0, ...b1, ...a1, ...a1, ...b1, ...at(1, 0));
    // lit like the ground, a little rounded
    for (let k = 0; k < 9; k++) normal.push(x * 0.3, 0.95, z * 0.3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  return g;
}

function bladeMaterial(reach: { value: number }): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({
    color: "#7f9a4a",
    side: THREE.DoubleSide,
  });
  material.customProgramCacheKey = () => "meadow";
  material.onBeforeCompile = (shader) => {
    feelWind(shader);
    treading(shader);
    shader.uniforms.uReach = reach;
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>\n${WIND}\n${TREAD}\nuniform float uReach;\nvarying float vTall, vBent;`,
      )
      .replace(
        "#include <project_vertex>",
        /* glsl */ `
        vTall = position.y;
        vec3 root = instanceMatrix[3].xyz;
        float away = distance(root.xz, cameraPosition.xz) / uReach;
        transformed.y *= 1.0 - smoothstep(0.6, 1.0, away);
        // far blades are a little wider, else they are thinner than a point of the screen
        transformed.xz *= 1.0 + away * 1.2;
        vec4 mvPosition = instanceMatrix * vec4(transformed, 1.0);
        vec2 push = windAt(root.xz);
        float strong = length(push);
        float own = root.x * 12.9 + root.z * 7.7 + float(gl_VertexID / 9);
        vec2 bend = push * 0.052 * (1.0 + 0.3 * sin(uTime * 3.4 + own)) * vTall * vTall;
        mvPosition.xz += bend;
        mvPosition.y -= dot(bend, bend) * 2.5;
        vBent = strong / (1.0 + uForce) * vTall;
        if (away * uReach < 9.0) mvPosition.xyz = tread(mvPosition.xyz, root, vTall);
        mvPosition = modelViewMatrix * mvPosition;
        gl_Position = projectionMatrix * mvPosition;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vTall, vBent;")
      .replace(
        "#include <color_fragment>",
        "#include <color_fragment>\ndiffuseColor.rgb *= mix(0.42, 1.16, vTall) * (0.90 + 0.42 * vBent);",
      )
      .replace(
        "#include <normal_fragment_begin>",
        "vec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;",
      );
    sunThrough(shader, 0.7);
  };
  return material;
}
