import * as THREE from "three";
import type { HeroClothes } from "../entities/HeroClothes";

/** The sock above this height, in metres, belongs to his leg and not to the shoe. */
const SHAFT = 0.1;

/** Nobody goes to bed with his shoes on: they wait on the floor where he took them off. */
export class BedsideShoes {
  private readonly scene: THREE.Scene;
  private readonly clothes: HeroClothes;
  private readonly pair = new THREE.Group();

  constructor(scene: THREE.Scene, clothes: HeroClothes) {
    this.scene = scene;
    this.clothes = clothes;
  }

  /** He sits on the bed with his feet on the floor: exactly there the shoes remain. */
  takeOff(): void {
    if (this.pair.parent) return;
    for (const shoe of this.clothes.barefoot(true)) {
      const copy = new THREE.Mesh(standing(shoe), shoe.material);
      copy.castShadow = copy.receiveShadow = true;
      this.pair.add(copy);
    }
    this.scene.add(this.pair);
  }

  putOn(): void {
    if (!this.pair.parent) return;
    this.clothes.barefoot(false);
    for (const shoe of this.pair.children) (shoe as THREE.Mesh).geometry.dispose();
    this.pair.clear();
    this.pair.removeFromParent();
  }
}

/** The form of a shoe as his foot holds it now, without any bones. */
function standing(shoe: THREE.SkinnedMesh): THREE.BufferGeometry {
  shoe.updateWorldMatrix(true, false);
  const { index, attributes } = shoe.geometry;
  const { array } = index!;
  const points = new Float32Array(attributes.position.count * 3);
  const p = new THREE.Vector3();
  for (let i = 0; i < attributes.position.count; i++)
    shoe.getVertexPosition(i, p).applyMatrix4(shoe.matrixWorld).toArray(points, i * 3);
  const form = new THREE.BufferGeometry();
  form.setAttribute("position", new THREE.BufferAttribute(points, 3));
  if (attributes.uv) form.setAttribute("uv", attributes.uv);
  const height = (i: number) => points[i * 3 + 1];
  let top = Infinity;
  for (let i = 0; i < attributes.position.count; i++) top = Math.min(top, height(i) + SHAFT);
  const outside: number[] = [];
  const inside: number[] = []; // one looks into an empty shoe
  for (let i = 0; i < array.length; i += 3) {
    const [a, b, c] = [array[i], array[i + 1], array[i + 2]];
    if (Math.min(height(a), height(b), height(c)) >= top) continue;
    outside.push(a, b, c);
    inside.push(c, b, a);
  }
  // the rim is even all round
  for (let i = 1; i < points.length; i += 3) points[i] = Math.min(points[i], top);
  form.setIndex(outside);
  form.computeVertexNormals();
  form.setIndex([...outside, ...inside]);
  return form;
}
