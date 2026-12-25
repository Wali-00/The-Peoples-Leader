import * as THREE from "three";

/** A paper that the player can take with a click. */
export interface Paper {
  name: string;
  mesh: THREE.Mesh;
  /** Where it lies at first, as its parent sees it. */
  home: THREE.Vector3;
  turn: number;
  /** So wide and high it is, in metres. */
  size: [wide: number, high: number];
}

/** Ink and letters of everything that is written by hand. */
export const INK = "#1f2f6b";
export const HAND = '"Hind Siliguri", sans-serif';

/** Puts a new paper on its back into a group. under = metres below it. */
export function layPaper(
  parent: THREE.Object3D,
  name: string,
  size: [number, number],
  thick: number,
  front: THREE.Texture,
  [x, z]: [number, number],
  turn: number,
  under = 0,
): Paper {
  const edge = new THREE.MeshStandardMaterial({ color: "#e5dbc2", roughness: 0.9 });
  const top = new THREE.MeshStandardMaterial({
    map: front,
    roughness: 0.85,
    emissive: "#ffcf70",
    emissiveMap: front,
    emissiveIntensity: 0,
  });
  // the front of the box looks up when it lies on the table
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size, thick), [
    edge,
    edge,
    edge,
    edge,
    top,
    edge,
  ]);
  const home = new THREE.Vector3(x, under + thick / 2 + 0.001, z);
  const paper = { name, mesh, home, turn, size };
  mesh.receiveShadow = mesh.castShadow = true;
  parent.add(mesh);
  layBack(paper);
  return paper;
}

/** How strongly a paper shines, 0..1, so that one sees what can be taken. */
export function shine({ mesh }: Paper, strength: number): void {
  const top = (mesh.material as THREE.Material[])[4] as THREE.MeshStandardMaterial;
  top.emissiveIntensity = strength;
}

/** It lies where it was at first. */
export function layBack(paper: Paper): void {
  const { mesh, home, turn } = paper;
  mesh.position.copy(home);
  mesh.rotation.set(-Math.PI / 2, 0, turn);
  mesh.scale.setScalar(1);
  mesh.visible = true;
  shine(paper, 0);
}

/** Paints one side of a paper; old paper is darker towards its edges. */
export function sheet(
  wide: number,
  high: number,
  paint: (c: CanvasRenderingContext2D) => void,
  color = "#f1e8d2",
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = wide;
  canvas.height = high;
  const c = canvas.getContext("2d")!;
  c.fillStyle = color;
  c.fillRect(0, 0, wide, high);
  paint(c);
  // old paper: darker towards its edges
  const age = c.createRadialGradient(wide / 2, high / 2, high * 0.3, wide / 2, high / 2, high * 0.85);
  age.addColorStop(0, "rgba(120,80,20,0)");
  age.addColorStop(1, "rgba(120,80,20,0.28)");
  c.fillStyle = age;
  c.fillRect(0, 0, wide, high);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}
