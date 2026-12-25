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

const CELL = 0.5;
const MIN = new THREE.Vector3(-14, 0, -72);
const SIZE = { x: 57, y: 15, z: 289 };

/**
 * More than a hundred lamps light the night bazaar: far too many to calculate for
 * every pixel. So the light of all lamps is worked out once, on a grid of points
 * in the air: how much arrives there and from which side. Every surface then just
 * looks up its light in that grid.
 */
export class LampLight {
  private readonly amount: THREE.Data3DTexture;
  private readonly side: THREE.Data3DTexture;
  private readonly uniforms: Record<string, THREE.IUniform>;

  constructor(lamps: Lamp[], screens: Screen[]) {
    const count = SIZE.x * SIZE.y * SIZE.z;
    const light = new Float32Array(count * 4);
    const flow = new Float32Array(count * 4);
    for (const lamp of lamps) LampLight.shine(lamp, screens, light, flow);
    LampLight.bounce(light);
    // direction = where most of the light comes from; its length = how one-sided
    for (let i = 0; i < count; i++) {
      const sum = light[i * 4] + light[i * 4 + 1] + light[i * 4 + 2] + 1e-5;
      for (let k = 0; k < 3; k++) flow[i * 4 + k] /= sum;
    }
    this.amount = LampLight.texture(light);
    this.side = LampLight.texture(flow);
    this.uniforms = {
      uLampAmount: { value: this.amount },
      uLampSide: { value: this.side },
      uLampMin: { value: MIN.clone().subScalar(CELL / 2) },
      uLampSize: {
        value: new THREE.Vector3(SIZE.x, SIZE.y, SIZE.z).multiplyScalar(CELL),
      },
    };
  }

  private static shine(
    lamp: Lamp,
    screens: Screen[],
    light: Float32Array,
    flow: Float32Array,
  ): void {
    const { at, range } = lamp;
    const near = screens.filter(
      (s) => s.z0 < at.z + range && s.z1 > at.z - range,
    );
    const from = (v: number, min: number) =>
      Math.max(0, Math.ceil((v - range - min) / CELL));
    const to = (v: number, min: number, size: number) =>
      Math.min(size - 1, Math.floor((v + range - min) / CELL));
    for (let k = from(at.z, MIN.z); k <= to(at.z, MIN.z, SIZE.z); k++)
      for (let j = from(at.y, MIN.y); j <= to(at.y, MIN.y, SIZE.y); j++)
        for (let i = from(at.x, MIN.x); i <= to(at.x, MIN.x, SIZE.x); i++) {
          const x = MIN.x + i * CELL;
          const y = MIN.y + j * CELL;
          const z = MIN.z + k * CELL;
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
          if (power < 1e-4 || LampLight.blocked(near, at, x, y, z)) continue;
          const n = (k * SIZE.y + j) * SIZE.x + i;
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
  private static bounce(light: Float32Array): void {
    let from = light.slice();
    let to = new Float32Array(light.length);
    const steps = [1, SIZE.x, SIZE.x * SIZE.y];
    const sizes = [SIZE.x, SIZE.y, SIZE.z];
    const reach = 3;
    for (let axis = 0; axis < 3; axis++) {
      const step = steps[axis];
      const size = sizes[axis];
      for (let n = 0; n < light.length / 4; n++) {
        const at = Math.floor(n / step) % size;
        for (let c = 0; c < 3; c++) {
          let sum = 0;
          for (let r = -reach; r <= reach; r++) {
            const p = at + r;
            if (p >= 0 && p < size)
              sum += Math.min(9, from[(n + r * step) * 4 + c]);
          }
          to[n * 4 + c] = sum / (reach * 2 + 1);
        }
      }
      [from, to] = [to, from];
    }
    for (let i = 0; i < light.length; i++) light[i] += from[i] * 0.3;
  }

  private static texture(data: Float32Array): THREE.Data3DTexture {
    const half = new Uint16Array(data.length);
    for (let i = 0; i < data.length; i++)
      half[i] = THREE.DataUtils.toHalfFloat(
        THREE.MathUtils.clamp(data[i], -6e4, 6e4),
      );
    const t = new THREE.Data3DTexture(half, SIZE.x, SIZE.y, SIZE.z);
    t.type = THREE.HalfFloatType;
    t.format = THREE.RGBAFormat;
    t.minFilter = t.magFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    return t;
  }

  /** Makes a material receive the light of all lamps. */
  light(material: THREE.Material): void {
    if (material.userData.lampLit) return;
    material.userData.lampLit = true;
    const before = material.onBeforeCompile;
    material.onBeforeCompile = (shader, renderer) => {
      before.call(material, shader, renderer);
      Object.assign(shader.uniforms, this.uniforms);
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
          uniform highp sampler3D uLampAmount, uLampSide;
          uniform vec3 uLampMin, uLampSize;`,
        )
        .replace(
          "#include <lights_fragment_end>",
          /* glsl */ `
          {
            // a step away from the surface, so light does not leak through roofs
            vec3 lampN = (vec4(geometryNormal, 0.0) * viewMatrix).xyz;
            vec3 lampP = (vec4(-vViewPosition, 0.0) * viewMatrix).xyz + cameraPosition + lampN * 0.34;
            vec3 lampUv = (lampP - uLampMin) / uLampSize;
            vec3 lampE = texture(uLampAmount, lampUv).rgb;
            vec3 lampD = texture(uLampSide, lampUv).xyz;
            float oneSided = clamp(length(lampD), 0.001, 1.0);
            IncidentLight lamp;
            lamp.visible = true;
            lamp.direction = normalize((viewMatrix * vec4(lampD, 0.0)).xyz);
            lamp.color = lampE * oneSided;
            RE_Direct(lamp, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
            irradiance += lampE * (1.0 - oneSided * 0.75) * (0.62 + 0.38 * dot(geometryNormal, lamp.direction));
          }
          #include <lights_fragment_end>`,
        );
    };
    material.customProgramCacheKey = () => `lamps|${before.toString()}`;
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
    this.amount.dispose();
    this.side.dispose();
  }
}
