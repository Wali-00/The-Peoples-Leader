import * as THREE from "three";
import { BONE } from "./pose";

/** Points round a leg. */
const AROUND = 14;
/** Usual thickness (metres) of a leg: 0 = ankle, 1 = knee, 2 = hip. */
const SHAPE: [at: number, thick: number][] = [
  [0, 0.037],
  [0.3, 0.043],
  [0.66, 0.057],
  [0.9, 0.05],
  [1, 0.052],
  [1.12, 0.053],
  [1.5, 0.068],
  [2, 0.08],
];
/** Trousers end at the hip; skin ends earlier, it must not touch the lungi from inside. */
const TOP = { skin: 1.62, cloth: 2 };
/** The rings lie closer together where the knee bends. */
const RINGS = [0.45, 0.55, 0.65, 0.75, 0.84, 0.91, 0.96, 1, 1.04, 1.09, 1.16, 1.3, 1.45, 1.62, 1.75, 1.88, 2];
/** How far above and below the knee the skin bends with it. */
const KNEE = 0.12;

const usual = (at: number): number => {
  const next = Math.max(1, SHAPE.findIndex(([a]) => a >= at));
  const [[a, low], [b, high]] = [SHAPE[next - 1], SHAPE[next]];
  return THREE.MathUtils.mapLinear(at, a, b, low, high);
};

/** The same for everybody with the same model. */
const made = new WeakMap<object, THREE.BufferGeometry>();

/**
 * Bodies and trousers were made only as far up as they are seen when a man stands: the
 * lungi hides his knees, the panjabi the upper end of his trousers. But when he runs or
 * kicks, his foot leaves the lungi, and without a leg it would fly alone through the air;
 * and when he sits, one looks into his trousers from above. This makes the missing part:
 * from the upper end of the skin or the cloth to the hip.
 */
export function longerLegs(body: THREE.SkinnedMesh, name: string, kind: keyof typeof TOP): THREE.SkinnedMesh {
  const key = body.geometry.attributes.position;
  let geometry = made.get(key);
  if (!geometry) made.set(key, (geometry = legs(body, TOP[kind])));
  const mesh = new THREE.SkinnedMesh(geometry, body.material);
  mesh.name = name;
  mesh.bind(body.skeleton, body.bindMatrix);
  body.parent!.add(mesh);
  mesh.position.copy(body.position);
  mesh.quaternion.copy(body.quaternion);
  mesh.scale.copy(body.scale);
  return mesh;
}

function legs(body: THREE.SkinnedMesh, top: number): THREE.BufferGeometry {
  const { bones, boneInverses } = body.skeleton;
  const { position, skinIndex, skinWeight, uv } = body.geometry.attributes;
  const bone = (name: string) => bones.findIndex((b) => b.name === BONE + name);
  const place = (index: number) =>
    new THREE.Vector3().setFromMatrixPosition(boneInverses[index].clone().invert());
  const back = body.bindMatrix.clone().invert();
  const [points, uvs, indices, weights, index]: number[][] = [[], [], [], [], []];
  const [at, p] = [new THREE.Vector3(), new THREE.Vector3()];

  for (const side of ["Left", "Right"]) {
    const [thigh, shin] = [bone(`${side}UpLeg`), bone(`${side}Leg`)];
    const [hip, knee, ankle] = [place(thigh), place(shin), place(bone(`${side}Foot`))];
    const up = new THREE.Vector3().subVectors(knee, ankle);
    const length = up.length();
    up.normalize();
    /** The middle of the leg at a height. */
    const centre = (high: number, out: THREE.Vector3) =>
      high <= 1 ? out.copy(ankle).addScaledVector(up, high * length) : out.lerpVectors(knee, hip, high - 1);
    const front = place(bone(`${side}ToeBase`)).sub(ankle);
    front.addScaledVector(up, -front.dot(up)).normalize();
    const across = new THREE.Vector3().crossVectors(up, front);

    const above = new THREE.Vector3().subVectors(hip, knee);
    const long = above.length();
    above.normalize();

    // where does the skin or the cloth end, and how thick is he there?
    const skin: { high: number; x: number; z: number; i: number }[] = [];
    for (let i = 0; i < position.count; i++) {
      let share = 0;
      for (let k = 0; k < 4; k++)
        if ([shin, thigh].includes(skinIndex.getComponent(i, k)))
          share += skinWeight.getComponent(i, k);
      if (share < 0.5) continue;
      at.fromBufferAttribute(position, i).applyMatrix4(body.bindMatrix);
      const beyond = p.subVectors(at, knee).dot(above) / long;
      const high = beyond > 0 ? 1 + beyond : p.subVectors(at, ankle).dot(up) / length;
      centre(high, p);
      skin.push({ high, x: at.sub(p).dot(across), z: at.dot(front), i });
    }
    const end = skin.reduce((most, { high }) => Math.max(most, high), 0);
    const edge = skin.filter(({ high }) => high > end - 0.06);
    const middle = edge.reduce(
      (sum, { x, z }) => sum.add(new THREE.Vector2(x, z)),
      new THREE.Vector2(),
    );
    middle.divideScalar(edge.length);
    const rim = Array.from({ length: AROUND }, (_, k) => {
      const angle = (k / AROUND) * Math.PI * 2;
      const [x, z] = [Math.sin(angle), Math.cos(angle)];
      const along = (p: { x: number; z: number }) => {
        const [dx, dz] = [p.x - middle.x, p.z - middle.y];
        return (dx * x + dz * z) / Math.hypot(dx, dz);
      };
      const nearest = edge.reduce((best, p) => (along(p) > along(best) ? p : best));
      const thick = Math.hypot(nearest.x - middle.x, nearest.z - middle.y);
      return { x, z, thick, i: nearest.i };
    });
    const mean = rim.reduce((sum, { thick }) => sum + thick, 0) / AROUND;

    const start = points.length / 3;
    // the first ring sits just inside the skin that is there already
    const rings = [end - 0.05, end, ...RINGS.filter((ring) => ring > end + 0.05 && ring <= top)];
    rings.forEach((ring, row) => {
      const round = THREE.MathUtils.smoothstep(ring, end, end + 0.35);
      const grown = (usual(ring) / usual(end)) * (row === 0 ? 0.94 : 1);
      const bent = THREE.MathUtils.smoothstep(ring, 1 - KNEE, 1 + KNEE);
      // the calf stands out behind
      const calf = Math.exp(-(((ring - 0.7) / 0.2) ** 2)) * 0.16 * mean * round;
      for (const { x, z, thick, i } of rim) {
        const r = THREE.MathUtils.lerp(thick, mean, round) * grown;
        centre(ring, at);
        const fade = THREE.MathUtils.clamp((top - ring) / (top - end), 0, 1);
        at.addScaledVector(across, x * r + middle.x * fade);
        at.addScaledVector(front, z * r + middle.y * fade - calf);
        at.applyMatrix4(back);
        points.push(at.x, at.y, at.z);
        uvs.push(uv.getX(i), uv.getY(i));
        indices.push(shin, thigh, 0, 0);
        weights.push(1 - bent, bent, 0, 0);
      }
      if (row === 0) return;
      for (let k = 0; k < AROUND; k++) {
        const [a, b] = [start + (row - 1) * AROUND + k, start + (row - 1) * AROUND + ((k + 1) % AROUND)];
        index.push(a, b, a + AROUND, b, b + AROUND, a + AROUND);
      }
    });
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setIndex(index);
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(indices, 4));
  geometry.setAttribute("skinWeight", new THREE.Float32BufferAttribute(weights, 4));
  geometry.computeVertexNormals();
  return geometry;
}
