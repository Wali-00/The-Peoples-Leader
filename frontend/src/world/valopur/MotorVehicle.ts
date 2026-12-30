import * as THREE from "three";
import { AssetLoader } from "../../engine/AssetLoader";

export type MotorKind = "cng" | "easybike" | "car";

/** The looks of the vehicles; their colours are painted on the points of the models. */
const LOOKS: Record<string, THREE.MeshStandardMaterialParameters> = {
  paint: { roughness: 0.3, metalness: 0.05, envMapIntensity: 1.1 },
  matte: { roughness: 0.85 },
  canvas: { roughness: 0.78, side: THREE.DoubleSide },
  metal: { roughness: 0.32, metalness: 0.75 },
  lamp: { roughness: 0.12, emissive: "#2a241c" },
  tint: { roughness: 0.06, metalness: 0.2, envMapIntensity: 1.3 },
  glass: {
    roughness: 0.04,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    side: THREE.DoubleSide,
  },
};

/** A car of the night. */
const DARK: Record<string, THREE.MeshStandardMaterialParameters> = {
  paint: { color: "#17181c", vertexColors: false, roughness: 0.24 },
  glass: { color: "#050607", opacity: 0.93, depthWrite: true },
  lamp: { emissive: "#6a5b48" },
};

/** Number plates: the middle on the body, width, height, and whether it looks back. */
const PLATES: Record<MotorKind, [at: [number, number, number], back: boolean][]> = {
  cng: [[[0, 0.49, -1.354], true]],
  easybike: [],
  car: [
    [[0, 0.43, 0], false],
    [[0, 0.6, 0], true],
  ],
};
const PLATE = { wide: 0.32, high: 0.1 };

/** A CNG, a battery rickshaw or a car. It drives towards +Z, its wheels touch y = 0. */
export class MotorVehicle {
  readonly root = new THREE.Group();
  private readonly wheels: { object: THREE.Object3D; radius: number }[] = [];
  private readonly body = new THREE.Group();
  private time = Math.random() * 9;

  /**
   * swap = the red parts are blue and the blue ones red, so two are not the same.
   * dark = black paint and black windows: nobody sees who sits in it.
   */
  static async load(kind: MotorKind, number: string, swap = false, dark = false) {
    const model = await AssetLoader.get().loadProp(kind);
    return new MotorVehicle(kind, model, number, swap, dark);
  }

  private constructor(
    kind: MotorKind,
    model: THREE.Object3D,
    number: string,
    swap: boolean,
    dark: boolean,
  ) {
    const looks = new Map<string, THREE.Material>();
    model.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const name = (mesh.material as THREE.Material).name.split(".")[0];
      let look = looks.get(name);
      if (!look) {
        look = new THREE.MeshStandardMaterial({
          vertexColors: true,
          ...(LOOKS[name] ?? LOOKS.matte),
          ...(dark ? DARK[name] : null),
        });
        looks.set(name, look);
      }
      mesh.material = look;
      mesh.castShadow = name !== "glass";
      mesh.receiveShadow = true;
      if (swap && name === "paint") swapColors(mesh.geometry);
    });
    model.updateMatrixWorld(true);
    for (const part of [...model.children]) {
      if (!part.name.startsWith("Wheel")) {
        this.body.add(part);
        continue;
      }
      this.wheels.push({ object: part, radius: part.position.y });
      this.root.add(part);
    }
    this.root.add(this.body);
    const plates = PLATES[kind];
    if (plates.length === 0) return;
    const picture = plateOf(number);
    for (const [at, back] of plates) {
      const plate = new THREE.Mesh(
        new THREE.PlaneGeometry(PLATE.wide, PLATE.high),
        new THREE.MeshStandardMaterial({ map: picture, roughness: 0.6 }),
      );
      plate.position.set(...at);
      if (at[2] === 0) plate.position.z = this.edge(at[1], back);
      if (back) plate.rotation.y = Math.PI;
      this.body.add(plate);
    }
  }

  /** Just in front of the front (or behind the back) of the body at this height. */
  private edge(y: number, back: boolean): number {
    const way = back ? 1 : -1;
    const ray = new THREE.Raycaster(
      new THREE.Vector3(0.1, y, -5 * way),
      new THREE.Vector3(0, 0, way),
    );
    const hit = ray.intersectObject(this.body, true)[0];
    return (hit?.point.z ?? 0) - way * 0.004;
  }

  /** metres = driven in all; push = how hard it speeds up (+) or brakes (-). */
  drive(dt: number, metres: number, speed: number, push: number): void {
    for (const { object, radius } of this.wheels)
      object.rotation.x = (metres / radius) % (Math.PI * 2);
    // the springs: it nods when it brakes and trembles a little on the old road
    this.time += dt * (1 + speed);
    const { rotation, position } = this.body;
    const nod = THREE.MathUtils.clamp(-push * 0.006, -0.012, 0.022);
    rotation.x = THREE.MathUtils.damp(rotation.x, nod, 6, dt);
    const rough = Math.min(1, speed / 5);
    rotation.z = Math.sin(this.time * 1.7) * Math.sin(this.time * 0.9) * 0.007 * rough;
    position.y = Math.sin(this.time * 2.9) * 0.004 * rough;
  }
}

/** Red becomes blue, blue becomes red. */
function swapColors(geometry: THREE.BufferGeometry): void {
  const c = geometry.attributes.color;
  if (!c) return;
  for (let i = 0; i < c.count; i++) {
    const red = c.getX(i);
    c.setX(i, c.getZ(i));
    c.setZ(i, red);
  }
}

/** A number plate with Bangla writing. */
function plateOf(number: string): THREE.Texture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 80;
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#eeeadb";
  c.fillRect(0, 0, 256, 80);
  c.strokeStyle = c.fillStyle = "#15171a";
  c.lineWidth = 4;
  c.strokeRect(5, 5, 246, 70);
  c.textAlign = "center";
  c.textBaseline = "middle";
  const [area, digits] = number.split("|");
  c.font = '700 25px "Hind Siliguri", sans-serif';
  c.fillText(area, 128, 25);
  c.font = '700 32px "Hind Siliguri", sans-serif';
  c.fillText(digits, 128, 56);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
