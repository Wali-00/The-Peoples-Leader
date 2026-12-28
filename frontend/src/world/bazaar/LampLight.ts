import * as THREE from "three";

export interface Lamp {
  at: THREE.Vector3;
  /** Colour times strength. */
  light: THREE.Color;
  /** Metres it reaches. */
  range: number;
  /** Shines only downwards, like a street lamp under its hood. */
  hooded?: boolean;
}

/** A thin wall or roof that stops light: a line in x and y, stretched along z. */
export interface Screen {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  z0: number;
  z1: number;
}

/** A row of shops, or any other group of lamps with what stops their light. */
export interface LampRow {
  lamps: Lamp[];
  screens: Screen[];
  /** The row was planned along z and then moved: lamps and screens are measured before that. */
  moved?: THREE.Matrix4;
}

/** Lamps that are lit and put out in a film, all of them together: a third and a fourth light in the grid. */
export interface Switched {
  lamps: Lamp[];
  /** Colour times strength now; black = they are out. */
  now: THREE.Color;
}

/** The points in the air: the first one, how many there are, and metres between two of them. */
export interface LampGrid {
  min: THREE.Vector3;
  size: { x: number; y: number; z: number };
  cell: number;
}

/** The road of the night bazaar. */
const ROAD: LampGrid = {
  min: new THREE.Vector3(-14, 0, -72),
  size: { x: 57, y: 15, z: 289 },
  cell: 0.5,
};

/** Before the lamps are lit for the first time there is nothing to look up. */
const nothing = () => {
  const t = new THREE.Data3DTexture(new Uint8Array(4), 1, 1, 1);
  t.needsUpdate = true;
  return t;
};

/**
 * More than a hundred lamps light a bazaar at night: far too many to calculate for
 * every pixel. So the light of all lamps is worked out once, on a grid of points
 * in the air: how much arrives there and from which side. Every surface then just
 * looks up its light in that grid.
 */
export class LampLight {
  private readonly rows: LampRow[];
  private readonly grid: LampGrid;
  private readonly switched: [Switched, Switched] | null;
  private readonly amount = { value: nothing() };
  private readonly side = { value: nothing() };
  /** 1 = the lamps are on. */
  private readonly on = { value: 0 };
  private ready = false;
  /** The grid, for every program that looks up the light. */
  readonly uniforms: Record<string, THREE.IUniform>;
  /** What every material that is lit did before with its program. */
  private readonly lit = new WeakMap<THREE.Material, THREE.Material["onBeforeCompile"]>();

  /** switched = two groups of lamps that a film lights and puts out. */
  constructor(rows: LampRow[], grid = ROAD, switched: [Switched, Switched] | null = null) {
    this.rows = rows;
    this.grid = grid;
    this.switched = switched;
    const { min, size, cell } = grid;
    this.uniforms = {
      uLampOn: this.on,
      uLampAmount: this.amount,
      uLampSide: this.side,
      uLampMin: { value: min.clone().subScalar(cell / 2) },
      uLampSize: { value: new THREE.Vector3(size.x, size.y, size.z).multiplyScalar(cell) },
      uLampFirst: { value: switched?.[0].now ?? new THREE.Color(0) },
      uLampSecond: { value: switched?.[1].now ?? new THREE.Color(0) },
    };
  }

  /** All lamps on or off. The first time their light is worked out, which takes a moment. */
  switch(on: boolean): void {
    this.on.value = on ? 1 : 0;
    if (!on || this.ready) return;
    this.ready = true;
    const { x, y, z } = this.grid.size;
    const count = x * y * z;
    const light = new Float32Array(count * 4);
    const flow = new Float32Array(count * 4);
    for (const row of this.rows)
      for (const lamp of row.lamps) this.shine(lamp, row, light, flow);
    this.bounce(light);
    // direction = where most of the light comes from; its length = how one-sided
    for (let i = 0; i < count; i++) {
      const sum = light[i * 4] + light[i * 4 + 1] + light[i * 4 + 2] + 1e-5;
      for (let k = 0; k < 3; k++) flow[i * 4 + k] /= sum;
    }
    // the fourth number of both pictures is free
    this.switched?.forEach(({ lamps }, i) => this.add(lamps, i === 0 ? light : flow));
    for (const [to, data] of [[this.amount, light], [this.side, flow]] as const) {
      to.value.dispose();
      to.value = this.texture(data);
    }
  }

  private shine(
    lamp: Lamp,
    { screens, moved }: LampRow,
    light: Float32Array,
    flow: Float32Array,
  ): void {
    const { min, size, cell } = this.grid;
    const { range } = lamp;
    const back = moved?.clone().invert();
    const at = moved ? lamp.at.clone().applyMatrix4(moved) : lamp.at;
    const p = new THREE.Vector3();
    const near = screens.filter(
      (s) => s.z0 < lamp.at.z + range && s.z1 > lamp.at.z - range,
    );
    const first = (axis: "x" | "y" | "z") =>
      Math.max(0, Math.ceil((at[axis] - range - min[axis]) / cell));
    const last = (axis: "x" | "y" | "z") =>
      Math.min(size[axis] - 1, Math.floor((at[axis] + range - min[axis]) / cell));
    for (let k = first("z"); k <= last("z"); k++)
      for (let j = first("y"); j <= last("y"); j++)
        for (let i = first("x"); i <= last("x"); i++) {
          const x = min.x + i * cell;
          const y = min.y + j * cell;
          const z = min.z + k * cell;
          const dx = at.x - x;
          const dy = at.y - y;
          const dz = at.z - z;
          const d2 = dx * dx + dy * dy + dz * dz;
          if (d2 > range * range) continue;
          const edge = 1 - (d2 / (range * range)) ** 2;
          let power = (edge * edge) / (d2 + 0.35);
          const d = Math.sqrt(d2) + 1e-4;
          if (lamp.hooded)
            power *= THREE.MathUtils.smoothstep(dy / d, -0.05, 0.45);
          if (power < 1e-4) continue;
          p.set(x, y, z);
          if (back) p.applyMatrix4(back);
          if (LampLight.blocked(near, lamp.at, p.x, p.y, p.z)) continue;
          const n = (k * size.y + j) * size.x + i;
          const { r, g, b } = lamp.light;
          light[n * 4] += r * power;
          light[n * 4 + 1] += g * power;
          light[n * 4 + 2] += b * power;
          const sum = (r + g + b) * power;
          flow[n * 4] += (dx / d) * sum;
          flow[n * 4 + 1] += (dy / d) * sum;
          flow[n * 4 + 2] += (dz / d) * sum;
        }
  }

  /** The plain strength of some lamps in the open air, as the fourth number of every point. */
  private add(lamps: Lamp[], to: Float32Array): void {
    const { min, size, cell } = this.grid;
    for (const { at, range } of lamps) {
      const ends = (axis: "x" | "y" | "z") => [
        Math.max(0, Math.ceil((at[axis] - range - min[axis]) / cell)),
        Math.min(size[axis] - 1, Math.floor((at[axis] + range - min[axis]) / cell)),
      ];
      const [[x0, x1], [y0, y1], [z0, z1]] = [ends("x"), ends("y"), ends("z")];
      for (let k = z0; k <= z1; k++)
        for (let j = y0; j <= y1; j++)
          for (let i = x0; i <= x1; i++) {
            const dx = at.x - min.x - i * cell;
            const dy = at.y - min.y - j * cell;
            const dz = at.z - min.z - k * cell;
            const d2 = dx * dx + dy * dy + dz * dz;
            if (d2 > range * range) continue;
            const edge = 1 - (d2 / (range * range)) ** 2;
            to[((k * size.y + j) * size.x + i) * 4 + 3] += (edge * edge) / (d2 + 0.6);
          }
    }
  }

  private static blocked(
    screens: Screen[],
    a: THREE.Vector3,
    x: number,
    y: number,
    z: number,
  ): boolean {
    const rx = x - a.x;
    const ry = y - a.y;
    const rz = z - a.z;
    for (const s of screens) {
      if (s.z0 === s.z1) {
        // a side wall: a rectangle across the shop
        const t = (s.z0 - a.z) / rz;
        if (!(t > 0.02 && t < 0.98)) continue;
        const hx = a.x + rx * t;
        const hy = a.y + ry * t;
        if (hx > s.x0 && hx < s.x1 && hy > s.y0 && hy < s.y1) return true;
        continue;
      }
      const sx = s.x1 - s.x0;
      const sy = s.y1 - s.y0;
      const cross = rx * sy - ry * sx;
      if (Math.abs(cross) < 1e-6) continue;
      const qx = s.x0 - a.x;
      const qy = s.y0 - a.y;
      const t = (qx * sy - qy * sx) / cross;
      const u = (qx * ry - qy * rx) / cross;
      if (t < 0.02 || t > 0.98 || u < 0 || u > 1) continue;
      const hz = a.z + rz * t;
      if (hz > s.z0 && hz < s.z1) return true;
    }
    return false;
  }

  /** Walls and ground throw some light back: a wide blur of the direct light. */
  private bounce(light: Float32Array): void {
    const { size, cell } = this.grid;
    let from = light.slice();
    let to = new Float32Array(light.length);
    const steps = [1, size.x, size.x * size.y];
    const sizes = [size.x, size.y, size.z];
    const reach = Math.max(1, Math.round(1.5 / cell));
    for (let axis = 0; axis < 3; axis++) {
      const step = steps[axis];
      const long = sizes[axis];
      for (let n = 0; n < light.length / 4; n++) {
        const at = Math.floor(n / step) % long;
        for (let c = 0; c < 3; c++) {
          let sum = 0;
          for (let r = -reach; r <= reach; r++) {
            const p = at + r;
            if (p >= 0 && p < long)
              sum += Math.min(9, from[(n + r * step) * 4 + c]);
          }
          to[n * 4 + c] = sum / (reach * 2 + 1);
        }
      }
      [from, to] = [to, from];
    }
    for (let i = 0; i < light.length; i++) light[i] += from[i] * 0.3;
  }

  private texture(data: Float32Array): THREE.Data3DTexture {
    const { x, y, z } = this.grid.size;
    const half = new Uint16Array(data.length);
    for (let i = 0; i < data.length; i++)
      half[i] = THREE.DataUtils.toHalfFloat(
        THREE.MathUtils.clamp(data[i], -6e4, 6e4),
      );
    const t = new THREE.Data3DTexture(half, x, y, z);
    t.type = THREE.HalfFloatType;
    t.format = THREE.RGBAFormat;
    t.minFilter = t.magFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    return t;
  }

  /** Makes a material receive the light of all lamps. */
  light(material: THREE.Material): void {
    if (this.lit.get(material) === material.onBeforeCompile) return;
    const before = material.onBeforeCompile;
    const key = material.customProgramCacheKey.call(material);
    material.onBeforeCompile = (shader, renderer) => {
      before.call(material, shader, renderer);
      Object.assign(shader.uniforms, this.uniforms);
      // it was made from a material that is lit already
      if (shader.fragmentShader.includes("uLampAmount")) return;
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
          uniform highp sampler3D uLampAmount, uLampSide;
          uniform vec3 uLampMin, uLampSize;
          uniform float uLampOn;
          uniform vec3 uLampFirst, uLampSecond;
          // lamps of a film: the light comes from where it is stronger
          vec4 lampGroup(highp sampler3D field, int part, vec3 at) {
            vec3 off = 0.8 / uLampSize;
            float here = texture(field, at)[part];
            vec3 way = vec3(
              texture(field, at + vec3(off.x, 0.0, 0.0))[part] - texture(field, at - vec3(off.x, 0.0, 0.0))[part],
              texture(field, at + vec3(0.0, off.y, 0.0))[part] - texture(field, at - vec3(0.0, off.y, 0.0))[part],
              texture(field, at + vec3(0.0, 0.0, off.z))[part] - texture(field, at - vec3(0.0, 0.0, off.z))[part]);
            return vec4(way, here);
          }`,
        )
        .replace(
          "#include <lights_fragment_end>",
          /* glsl */ `
          #ifndef LAMP_SHARE
            #define LAMP_SHARE 1.0 // a closed room has its own light
          #endif
          if (uLampOn * LAMP_SHARE > 0.0) {
            // a step away from the surface, so light does not leak through roofs
            vec3 lampN = (vec4(geometryNormal, 0.0) * viewMatrix).xyz;
            vec3 lampP = (vec4(-vViewPosition, 0.0) * viewMatrix).xyz + cameraPosition + lampN * 0.34;
            vec3 lampUv = (lampP - uLampMin) / uLampSize;
            vec3 lampE = texture(uLampAmount, lampUv).rgb * (LAMP_SHARE);
            vec3 lampD = texture(uLampSide, lampUv).xyz;
            float oneSided = clamp(length(lampD), 0.001, 1.0);
            IncidentLight lamp;
            lamp.visible = true;
            lamp.direction = normalize((viewMatrix * vec4(lampD + vec3(0.0, 1e-5, 0.0), 0.0)).xyz);
            lamp.color = lampE * oneSided;
            RE_Direct(lamp, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
            irradiance += lampE * (1.0 - oneSided * 0.75) * (0.62 + 0.38 * dot(geometryNormal, lamp.direction));
            for (int i = 0; i < 2; i++) {
              vec3 color = i == 0 ? uLampFirst : uLampSecond;
              if (color.r <= 0.0) continue;
              vec4 group = i == 0 ? lampGroup(uLampAmount, 3, lampUv) : lampGroup(uLampSide, 3, lampUv);
              if (group.w <= 0.0005) continue;
              float clear = clamp(length(group.xyz) / group.w, 0.0, 1.0);
              lamp.direction = normalize((viewMatrix * vec4(group.xyz + vec3(0.0, 1e-5, 0.0), 0.0)).xyz);
              lamp.color = color * group.w * (0.35 + 0.5 * clear) * (LAMP_SHARE);
              RE_Direct(lamp, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
              irradiance += color * group.w * (LAMP_SHARE) * (0.55 + 0.35 * dot(geometryNormal, lamp.direction));
            }
          }
          #include <lights_fragment_end>`,
        );
    };
    material.customProgramCacheKey = () => `lamps|${key}`;
    this.lit.set(material, material.onBeforeCompile);
    material.needsUpdate = true;
  }

  /** Lights every material below an object. */
  lightAll(root: THREE.Object3D): void {
    root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      for (const m of [mesh.material].flat())
        if (!(m instanceof THREE.MeshBasicMaterial)) this.light(m);
    });
  }

  dispose(): void {
    this.amount.value.dispose();
    this.side.value.dispose();
  }
}
