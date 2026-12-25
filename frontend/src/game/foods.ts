import * as THREE from "three";
import { GLASS } from "../world/bazaar/goods";

export type FoodId = "tea" | "biscuit" | "banana" | "shingara" | "bread" | "muri";

/** What the tea stall "মায়ের দোয়া চা ঘর" sells. */
export interface Food {
  id: FoodId;
  name: string;
  /** In taka. */
  price: number;
}

export const FOODS: Food[] = [
  { id: "tea", name: "দুধ চা", price: 10 },
  { id: "biscuit", name: "বিস্কুট", price: 5 },
  { id: "banana", name: "সাগর কলা", price: 10 },
  { id: "shingara", name: "গরম শিঙাড়া", price: 10 },
  { id: "bread", name: "বনরুটি", price: 15 },
  { id: "muri", name: "ঝালমুড়ি", price: 20 },
];

const mesh = (
  shape: THREE.BufferGeometry,
  color: string,
  roughness = 0.7,
): THREE.Mesh =>
  new THREE.Mesh(shape, new THREE.MeshStandardMaterial({ color, roughness }));

/** The thing itself, as he holds it: about 8 cm big, y is up. */
export function makeFood(id: FoodId): THREE.Object3D {
  const food = new THREE.Group();
  switch (id) {
    case "tea": {
      const tea = mesh(GLASS.clone(), "#a65a26", 0.15);
      const milk = mesh(new THREE.CylinderGeometry(0.031, 0.029, 0.004, 16), "#c98c55", 0.3);
      milk.position.y = 0.078;
      tea.position.y = milk.position.y - 0.078;
      food.add(tea, milk);
      break;
    }
    case "biscuit": {
      const biscuit = mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.009, 24), "#c8924c");
      biscuit.rotation.x = 1.2;
      biscuit.position.y = 0.05;
      food.add(biscuit);
      break;
    }
    case "banana": {
      const bend = new THREE.CatmullRomCurve3(
        [
          [0, 0, 0],
          [0, 0.05, 0.012],
          [0, 0.1, 0.012],
          [0, 0.145, -0.006],
        ].map((p) => new THREE.Vector3(...p)),
      );
      food.add(mesh(new THREE.TubeGeometry(bend, 16, 0.016, 7), "#d6b437"));
      const tip = mesh(new THREE.SphereGeometry(0.0155, 10, 8), "#efe2b8");
      tip.position.set(0, 0.145, -0.006);
      food.add(tip);
      break;
    }
    case "shingara": {
      const shape = new THREE.ConeGeometry(0.042, 0.06, 3, 4);
      const p = shape.attributes.position;
      for (let i = 0; i < p.count; i++) {
        // fat and a little uneven
        const k = 1 + 0.12 * Math.sin(p.getX(i) * 190 + p.getY(i) * 150);
        p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k);
      }
      shape.computeVertexNormals();
      const one = mesh(shape, "#b9772f", 0.5);
      one.position.y = 0.05;
      food.add(one);
      break;
    }
    case "bread": {
      const bun = mesh(new THREE.SphereGeometry(0.045, 20, 14), "#a8642c", 0.45);
      bun.scale.y = 0.7;
      bun.position.y = 0.05;
      food.add(bun);
      break;
    }
    case "muri": {
      // a paper cone full of puffed rice
      const cone = mesh(new THREE.ConeGeometry(0.038, 0.13, 20, 1, true), "#e4dcc6");
      cone.rotation.x = Math.PI;
      cone.position.y = 0.03;
      (cone.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
      food.add(cone);
      for (let i = 0; i < 34; i++) {
        const grain = mesh(new THREE.SphereGeometry(0.0055, 6, 5), i % 9 ? "#f1e8cf" : "#4f8a35");
        const a = i * 2.4;
        const d = Math.sqrt(i / 34) * 0.033;
        grain.position.set(Math.cos(a) * d, 0.1 - d * 0.35, Math.sin(a) * d);
        grain.scale.z = 1.6;
        grain.rotation.y = a * 3;
        food.add(grain);
      }
    }
  }
  food.traverse((o) => (o.castShadow = true));
  return food;
}
