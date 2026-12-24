import * as THREE from "three";
import { seededRandom } from "../layout";

/** A solid block: it stops light. */
export interface Block {
  min: THREE.Vector3;
  max: THREE.Vector3;
}

/** One visible side of a block: a rectangle that receives and returns light. */
export interface Panel {
  block: number;
  /** Which way it looks: axis 0..2 and side. */
  axis: number;
  side: 1 | -1;
  /** How much light it gives back. */
  albedo: (x: number, y: number, z: number) => THREE.Color;
  /** Metres per light point. */
  grain: number;
}

export interface Bulb {
  at: THREE.Vector3;
  light: THREE.Color;
}

/** The daylight outside. */
export interface Daylight {
  /** The way the sunlight travels. */
  sun: THREE.Vector3;
  sunLight: THREE.Color;
  sky: THREE.Color;
  ground: THREE.Color;
}

/** Where a panel lies in the picture of light. */
interface Placed extends Panel {
  x: number;
  y: number;
  w: number;
  h: number;
  first: number;
}

const RAYS = 192;
const AIR_RAYS = 160;
const BOUNCES = 7;
const WIDTH = 512;
/** The grid of light in the air. */
const STEP = 0.4;

const SKY = -1;
const GROUND = -2;

/**
 * Daylight in a building of blocks. Little sun gets in; most of what one sees is
 * light thrown back by floor and walls, again and again. That is worked out once:
 * for every spot of the walls (a picture of light) and for points in the air (used
 * by people and things).
 */
export class RoomLight {
  readonly picture: THREE.DataTexture;
  private readonly placed: Placed[] = [];
  private readonly byFace = new Map<number, Placed>();
  private readonly box: Float64Array;
  private readonly air: THREE.Data3DTexture[];
  private readonly uniforms: Record<string, THREE.IUniform>;
  private readonly height: number;
  private readonly random = seededRandom(11);
  private readonly day: Daylight;
  private readonly bulbs: Bulb[];
  /** Light points that lie inside another block, where nobody sees them. */
  private buried = new Uint8Array(0);
  /** What each light point of the walls sends out. */
  private glow = new Float32Array(0);

  constructor(
    blocks: Block[],
    panels: Panel[],
    bulbs: Bulb[],
    day: Daylight,
    area: THREE.Box3,
  ) {
    this.day = day;
    this.bulbs = bulbs;
    this.box = new Float64Array(blocks.length * 6);
    blocks.forEach((b, i) =>
      this.box.set([...b.min.toArray(), ...b.max.toArray()], i * 6),
    );
    this.height = this.place(blocks, panels);
    this.picture = this.lightWalls();
    const size = area.getSize(new THREE.Vector3());
    const count = [size.x, size.y, size.z].map((s) => Math.ceil(s / STEP) + 1);
    this.air = this.lightAir(area.min, count);
    this.uniforms = {
      uAirR: { value: this.air[0] },
      uAirG: { value: this.air[1] },
      uAirB: { value: this.air[2] },
      uAirMin: { value: area.min.clone().subScalar(STEP / 2) },
      uAirSize: {
        value: new THREE.Vector3(...count).multiplyScalar(STEP),
      },
    };
  }

  // ---------------------------------------------------------------- the walls

  /** Gives every panel its own rectangle in the picture of light. */
  private place(blocks: Block[], panels: Panel[]): number {
    const sized = panels.map((p) => {
      const b = blocks[p.block];
      const [u, v] = RoomLight.across(p.axis);
      const w = b.max.getComponent(u) - b.min.getComponent(u);
      const h = b.max.getComponent(v) - b.min.getComponent(v);
      return {
        ...p,
        w: Math.max(2, Math.min(WIDTH - 2, Math.ceil(w / p.grain))),
        h: Math.max(2, Math.ceil(h / p.grain)),
      };
    });
    let x = 0;
    let y = 0;
    let row = 0;
    let first = 0;
    for (const p of [...sized].sort((a, b) => b.h - a.h)) {
      if (x + p.w + 2 > WIDTH) {
        x = 0;
        y += row;
        row = 0;
      }
      const placed = { ...p, x: x + 1, y: y + 1, first };
      this.placed.push(placed);
      this.byFace.set(RoomLight.face(p.block, p.axis, p.side), placed);
      first += p.w * p.h;
      x += p.w + 2;
      row = Math.max(row, p.h + 2);
    }
    return y + row;
  }

  private static face(block: number, axis: number, side: number): number {
    return block * 6 + axis * 2 + (side > 0 ? 1 : 0);
  }

  /** The two axes along a side that looks along `axis`. */
  static across(axis: number): [number, number] {
    return axis === 0 ? [2, 1] : axis === 1 ? [0, 2] : [0, 1];
  }

  /** Middle of a light point in the room. */
  private spot(p: Placed, i: number, j: number): [number, number, number] {
    const at: [number, number, number] = [0, 0, 0];
    const [u, v] = RoomLight.across(p.axis);
    const b = p.block * 6;
    const { box } = this;
    at[u] =
      box[b + u] + ((box[b + 3 + u] - box[b + u]) * (i + 0.5)) / p.w;
    at[v] =
      box[b + v] + ((box[b + 3 + v] - box[b + v]) * (j + 0.5)) / p.h;
    at[p.axis] = box[b + p.axis + (p.side > 0 ? 3 : 0)] + p.side * 0.004;
    return at;
  }

  /**
   * Follows a ray. Returns the light point it hits, SKY or GROUND.
   * A wall that nobody sees counts as a dark one (-3).
   */
  private follow(
    x: number,
    y: number,
    z: number,
    dx: number,
    dy: number,
    dz: number,
  ): number {
    const { box } = this;
    const ix = 1 / (dx || 1e-9);
    const iy = 1 / (dy || 1e-9);
    const iz = 1 / (dz || 1e-9);
    let near = Infinity;
    let hit = -1;
    let axis = 0;
    for (let b = 0; b < box.length; b += 6) {
      const x0 = ((dx > 0 ? box[b] : box[b + 3]) - x) * ix;
      const x1 = ((dx > 0 ? box[b + 3] : box[b]) - x) * ix;
      const y0 = ((dy > 0 ? box[b + 1] : box[b + 4]) - y) * iy;
      const y1 = ((dy > 0 ? box[b + 4] : box[b + 1]) - y) * iy;
      if (x0 > y1 || y0 > x1) continue;
      const z0 = ((dz > 0 ? box[b + 2] : box[b + 5]) - z) * iz;
      const z1 = ((dz > 0 ? box[b + 5] : box[b + 2]) - z) * iz;
      const start = Math.max(x0, y0, z0);
      if (start > Math.min(x1, y1, z1) || start < 0 || start >= near) continue;
      near = start;
      hit = b / 6;
      axis = start === x0 ? 0 : start === y0 ? 1 : 2;
    }
    if (hit < 0) return dy > 0.02 ? SKY : GROUND;
    const away = [dx, dy, dz][axis] > 0 ? -1 : 1;
    const p = this.byFace.get(RoomLight.face(hit, axis, away));
    if (!p) return -3;
    const at = [x + dx * near, y + dy * near, z + dz * near];
    const [u, v] = RoomLight.across(axis);
    const b = hit * 6;
    const i = Math.floor(
      ((at[u] - box[b + u]) / (box[b + 3 + u] - box[b + u])) * p.w,
    );
    const j = Math.floor(
      ((at[v] - box[b + v]) / (box[b + 3 + v] - box[b + v])) * p.h,
    );
    return (
      p.first +
      THREE.MathUtils.clamp(j, 0, p.h - 1) * p.w +
      THREE.MathUtils.clamp(i, 0, p.w - 1)
    );
  }

  /** Light that comes straight from the bulbs. */
  private fromBulbs(
    at: [number, number, number],
    add: (light: THREE.Color, power: number, way: THREE.Vector3) => void,
  ): void {
    const way = new THREE.Vector3();
    for (const { at: bulb, light } of this.bulbs) {
      way.set(bulb.x - at[0], bulb.y - at[1], bulb.z - at[2]);
      const far = way.length();
      if (far > 9) continue;
      way.divideScalar(far);
      // anything between them?
      const { box } = this;
      let free = true;
      for (let b = 0; b < box.length && free; b += 6) {
        let from = 0;
        let to = far - 0.02;
        for (let k = 0; k < 3 && from <= to; k++) {
          const w = way.getComponent(k) || 1e-9;
          const t0 = (box[b + k] - at[k]) / w;
          const t1 = (box[b + 3 + k] - at[k]) / w;
          from = Math.max(from, Math.min(t0, t1));
          to = Math.min(to, Math.max(t0, t1));
        }
        if (from < to) free = false;
      }
      if (free) add(light, 1 / (far * far + 0.05), way);
    }
  }

  private inside(x: number, y: number, z: number, margin = 0): boolean {
    const { box } = this;
    for (let b = 0; b < box.length; b += 6)
      if (
        x > box[b] - margin &&
        x < box[b + 3] + margin &&
        y > box[b + 1] - margin &&
        y < box[b + 4] + margin &&
        z > box[b + 2] - margin &&
        z < box[b + 5] + margin
      )
        return true;
    return false;
  }

  private lightWalls(): THREE.DataTexture {
    const last = this.placed[this.placed.length - 1];
    const count = last.first + last.w * last.h;
    const hits = new Int32Array(count * RAYS);
    const albedo = new Float32Array(count * 3);
    const direct = new Float32Array(count * 3);
    const { sun, sunLight, sky, ground } = this.day;
    this.buried = new Uint8Array(count);
    for (const p of this.placed) {
      const [u, v] = RoomLight.across(p.axis);
      const facing = -sun.getComponent(p.axis) * p.side;
      for (let j = 0; j < p.h; j++)
        for (let i = 0; i < p.w; i++) {
          const n = p.first + j * p.w + i;
          const at = this.spot(p, i, j);
          if (this.inside(...at)) {
            this.buried[n] = 1;
            hits.fill(-3, n * RAYS, (n + 1) * RAYS);
            continue;
          }
          const c = p.albedo(...at);
          albedo.set([c.r, c.g, c.b], n * 3);
          // the sun itself is a real light: here it only counts for what it lights up
          if (
            facing > 0 &&
            this.follow(...at, -sun.x, -sun.y, -sun.z) === SKY
          ) {
            direct[n * 3] = sunLight.r * facing;
            direct[n * 3 + 1] = sunLight.g * facing;
            direct[n * 3 + 2] = sunLight.b * facing;
          }
          const turn = this.random();
          const shift = this.random();
          const d = [0, 0, 0];
          for (let r = 0; r < RAYS; r++) {
            // evenly over the half sphere, more towards the front
            const k = (r + shift) / RAYS;
            const a = (r * 0.61803399 + turn) * Math.PI * 2;
            const s = Math.sqrt(k);
            d[u] = Math.cos(a) * s;
            d[v] = Math.sin(a) * s;
            d[p.axis] = Math.sqrt(1 - k) * p.side;
            hits[n * RAYS + r] = this.follow(...at, d[0], d[1], d[2]);
          }
        }
    }

    // straight from the bulbs
    const lamps = new Float32Array(count * 3);
    for (const p of this.placed)
      for (let n = 0; n < p.w * p.h; n++) {
        if (this.buried[p.first + n]) continue;
        const at = this.spot(p, n % p.w, Math.floor(n / p.w));
        this.fromBulbs(at, (light, power, way) => {
          const f = way.getComponent(p.axis) * p.side * power;
          if (f <= 0) return;
          lamps[(p.first + n) * 3] += light.r * f;
          lamps[(p.first + n) * 3 + 1] += light.g * f;
          lamps[(p.first + n) * 3 + 2] += light.b * f;
        });
      }

    let light = new Float32Array(count * 3);
    this.glow = new Float32Array(count * 3);
    for (let round = 0; round < BOUNCES; round++) {
      for (let i = 0; i < light.length; i++)
        this.glow[i] =
          (albedo[i] * (light[i] + direct[i] + lamps[i])) / Math.PI;
      const next = new Float32Array(count * 3);
      for (let n = 0; n < count; n++) {
        let r = 0;
        let g = 0;
        let b = 0;
        for (let k = n * RAYS; k < (n + 1) * RAYS; k++) {
          const h = hits[k];
          if (h >= 0) {
            r += this.glow[h * 3];
            g += this.glow[h * 3 + 1];
            b += this.glow[h * 3 + 2];
          } else if (h !== -3) {
            const c = h === SKY ? sky : ground;
            r += c.r;
            g += c.g;
            b += c.b;
          }
        }
        next[n * 3] = (r / RAYS) * Math.PI;
        next[n * 3 + 1] = (g / RAYS) * Math.PI;
        next[n * 3 + 2] = (b / RAYS) * Math.PI;
      }
      light = next;
    }
    for (let i = 0; i < light.length; i++) light[i] += lamps[i];
    return this.paint(light);
  }

  /** Gives points inside other blocks the light of the nearest seen ones. */
  private unbury(p: Placed, light: Float32Array): void {
    let hidden = this.buried.slice(p.first, p.first + p.w * p.h);
    for (let round = 0; round < 6; round++) {
      const next = hidden.slice();
      for (let n = 0; n < hidden.length; n++) {
        if (!hidden[n]) continue;
        const i = n % p.w;
        const near = [n - p.w, n + p.w];
        if (i > 0) near.push(n - 1);
        if (i < p.w - 1) near.push(n + 1);
        const seen = near.filter(
          (m) => m >= 0 && m < hidden.length && !hidden[m],
        );
        if (seen.length === 0) continue;
        for (let c = 0; c < 3; c++)
          light[n * 3 + c] =
            seen.reduce((sum, m) => sum + light[m * 3 + c], 0) / seen.length;
        next[n] = 0;
      }
      hidden = next;
    }
  }

  /** Smooths each panel a little and writes it into the picture, with a border. */
  private paint(light: Float32Array): THREE.DataTexture {
    const data = new Uint16Array(WIDTH * this.height * 4);
    const one = THREE.DataUtils.toHalfFloat(1);
    for (const p of this.placed) {
      const read = (from: Float32Array, i: number, j: number, c: number) =>
        from[
          (THREE.MathUtils.clamp(j, 0, p.h - 1) * p.w +
            THREE.MathUtils.clamp(i, 0, p.w - 1)) *
            3 +
            c
        ];
      let now = light.slice(p.first * 3, (p.first + p.w * p.h) * 3);
      this.unbury(p, now);
      for (let round = 0; round < 2; round++) {
        const soft = new Float32Array(now.length);
        for (let j = 0; j < p.h; j++)
          for (let i = 0; i < p.w; i++)
            for (let c = 0; c < 3; c++) {
              let sum = 0;
              for (let y = -1; y <= 1; y++)
                for (let x = -1; x <= 1; x++)
                  sum +=
                    read(now, i + x, j + y, c) * (2 - Math.abs(x)) * (2 - Math.abs(y));
              soft[(j * p.w + i) * 3 + c] = sum / 16;
            }
        now = soft;
      }
      for (let j = -1; j <= p.h; j++)
        for (let i = -1; i <= p.w; i++) {
          const o = ((p.y + j) * WIDTH + p.x + i) * 4;
          for (let c = 0; c < 3; c++)
            data[o + c] = THREE.DataUtils.toHalfFloat(read(now, i, j, c));
          data[o + 3] = one;
        }
    }
    const t = new THREE.DataTexture(
      data,
      WIDTH,
      this.height,
      THREE.RGBAFormat,
      THREE.HalfFloatType,
    );
    t.minFilter = t.magFilter = THREE.LinearFilter;
    t.channel = 1;
    t.needsUpdate = true;
    return t;
  }

  /** Place in the picture of light for a point of a panel, a and b from 0 to 1. */
  uv(block: number, axis: number, side: 1 | -1, a: number, b: number): [number, number] {
    const p = this.byFace.get(RoomLight.face(block, axis, side))!;
    return [(p.x + a * p.w) / WIDTH, (p.y + b * p.h) / this.height];
  }

  // ---------------------------------------------------------------- the air

  /**
   * Light in the air: at each point its amount and the side it comes from, for red,
   * green and blue. A surface there that looks along n receives amount + side . n
   */
  private lightAir(min: THREE.Vector3, count: number[]): THREE.Data3DTexture[] {
    const [nx, ny, nz] = count;
    const total = nx * ny * nz;
    const data = [0, 1, 2].map(() => new Float32Array(total * 4));
    const good = new Uint8Array(total);
    const above = this.day.sky.toArray();
    const below = this.day.ground.toArray();
    const rays = Array.from({ length: AIR_RAYS }, (_, r) => {
      const y = 1 - (2 * (r + 0.5)) / AIR_RAYS;
      const s = Math.sqrt(1 - y * y);
      const a = r * 2.39996323;
      return new THREE.Vector3(Math.cos(a) * s, y, Math.sin(a) * s);
    });
    for (let n = 0; n < total; n++) {
      const at: [number, number, number] = [
        min.x + (n % nx) * STEP,
        min.y + (Math.floor(n / nx) % ny) * STEP,
        min.z + Math.floor(n / nx / ny) * STEP,
      ];
      if (this.inside(...at, 0.02)) continue;
      good[n] = 1;
      const put = (c: number, amount: number, way: THREE.Vector3) => {
        const d = data[c];
        d[n * 4] += amount / 4;
        d[n * 4 + 1] += (way.x * amount) / 2;
        d[n * 4 + 2] += (way.y * amount) / 2;
        d[n * 4 + 3] += (way.z * amount) / 2;
      };
      const share = (4 * Math.PI) / AIR_RAYS;
      for (const d of rays) {
        const h = this.follow(...at, d.x, d.y, d.z);
        if (h === -3) continue;
        for (let c = 0; c < 3; c++)
          put(
            c,
            (h >= 0
              ? this.glow[h * 3 + c]
              : (h === SKY ? above : below)[c]) * share,
            d,
          );
      }
      this.fromBulbs(at, (light, power, way) => {
        light.toArray().forEach((v, c) => put(c, v * power, way));
      });
    }
    // points inside walls take the light of their neighbours
    const steps = [1, nx, nx * ny];
    for (let round = 0; round < 2; round++) {
      const before = good.slice();
      for (let n = 0; n < total; n++) {
        if (before[n]) continue;
        let found = 0;
        const sum = [0, 1, 2].map(() => [0, 0, 0, 0]);
        for (const s of steps)
          for (const m of [n - s, n + s])
            if (m >= 0 && m < total && before[m]) {
              found++;
              for (let c = 0; c < 3; c++)
                for (let k = 0; k < 4; k++) sum[c][k] += data[c][m * 4 + k];
            }
        if (!found) continue;
        good[n] = 1;
        for (let c = 0; c < 3; c++)
          for (let k = 0; k < 4; k++) data[c][n * 4 + k] = sum[c][k] / found;
      }
    }
    return data.map((d) => {
      const half = new Uint16Array(d.length);
      for (let i = 0; i < d.length; i++)
        half[i] = THREE.DataUtils.toHalfFloat(d[i]);
      const t = new THREE.Data3DTexture(half, nx, ny, nz);
      t.type = THREE.HalfFloatType;
      t.format = THREE.RGBAFormat;
      t.minFilter = t.magFilter = THREE.LinearFilter;
      t.needsUpdate = true;
      return t;
    });
  }

  // ---------------------------------------------------------------- materials

  /**
   * Makes a material receive this light. Walls (with a lightMap) read the picture of
   * light, everything else the light in the air, `gain` times.
   */
  light(material: THREE.Material, gain = 1): void {
    if (material.userData.roomLit) return;
    material.userData.roomLit = true;
    const before = material.onBeforeCompile;
    const key = material.customProgramCacheKey.call(material);
    material.onBeforeCompile = (shader, renderer) => {
      before.call(material, shader, renderer);
      Object.assign(shader.uniforms, this.uniforms, {
        uAirGain: { value: gain },
      });
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          /* glsl */ `#include <common>
          uniform highp sampler3D uAirR, uAirG, uAirB;
          uniform vec3 uAirMin, uAirSize;
          uniform float uAirGain;
          // light on a side that looks along n; soft towards the dark, never below zero
          vec3 airOn(vec3 amount, mat3 side, vec3 n) {
            vec3 k = 1.0 + (side * n) / max(amount, vec3(1e-5));
            return amount * mix(0.25 / max(vec3(0.05), 1.0 - k), k, step(0.5, k));
          }`,
        )
        .replace(
          "#include <lights_fragment_maps>",
          /* glsl */ `
          {
            vec3 roomN = inverseTransformDirection(geometryNormal, viewMatrix);
            vec3 roomFlat = inverseTransformDirection(nonPerturbedNormal, viewMatrix);
            vec3 roomP = (vec4(-vViewPosition, 0.0) * viewMatrix).xyz + cameraPosition + roomFlat * 0.12;
            vec3 roomUv = (roomP - uAirMin) / uAirSize;
            vec4 airR = texture(uAirR, roomUv), airG = texture(uAirG, roomUv), airB = texture(uAirB, roomUv);
            mat3 side = transpose(mat3(airR.yzw, airG.yzw, airB.yzw));
            vec3 amount = vec3(airR.x, airG.x, airB.x);
            // colours from different sides mix a little, as in thin skin and hair
            float grey = dot(amount, vec3(0.3, 0.59, 0.11));
            vec3 even = vec3(0.3, 0.59, 0.11) * side / grey;
            for (int c = 0; c < 3; c++) {
              vec3 own = vec3(side[0][c], side[1][c], side[2][c]);
              own = mix(own, even * amount[c], 0.6);
              side[0][c] = own.x; side[1][c] = own.y; side[2][c] = own.z;
            }
            vec3 roomE = airOn(amount, side, roomN);
            #ifdef USE_LIGHTMAP
              // the picture knows the light of the flat wall; the air how its bumps differ
              vec3 flatE = airOn(amount, side, roomFlat);
              irradiance += texture2D(lightMap, vLightMapUv).rgb * clamp(roomE / flatE, 0.4, 2.2);
            #else
              irradiance += roomE * uAirGain;
            #endif
            // a soft shine from the side where most of the light comes from
            vec3 way = airR.yzw * 0.3 + airG.yzw * 0.59 + airB.yzw * 0.11;
            float strong = length(way) + 1e-5;
            vec3 toLight = normalize((viewMatrix * vec4(way, 0.0)).xyz);
            vec3 beam = amount / max(1e-4, dot(amount, vec3(0.3, 0.59, 0.11))) * strong * 2.0;
            reflectedLight.directSpecular += beam * saturate(dot(geometryNormal, toLight)) * BRDF_GGX(toLight, geometryViewDir, geometryNormal, material);
          }`,
        );
    };
    material.customProgramCacheKey = () => `room|${key}`;
    material.needsUpdate = true;
  }

  /** Lights every material below an object. */
  lightAll(root: THREE.Object3D, gain = 1): void {
    root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      for (const m of [mesh.material].flat())
        if (m instanceof THREE.MeshStandardMaterial) this.light(m, gain);
    });
  }

  dispose(): void {
    this.picture.dispose();
    for (const t of this.air) t.dispose();
  }
}
