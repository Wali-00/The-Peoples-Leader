import * as THREE from "three";

/** Clay as it is after many fires. */
const CLAY = "#876650";
const METAL = "#a9aaa8";

/** The wall from outside over the rim to the inside. */
const WALL: [r: number, y: number][] = [[0.3, 0], [0.285, 0.1], [0.25, 0.2], [0.215, 0.215], [0.18, 0.2], [0.185, 0]];

const lathe = (points: [r: number, y: number][], parts: number, from = 0, long = Math.PI * 2) =>
  new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), parts, from, long);

/** An earthen stove in a yard, with an empty pot on it; its mouth for the wood looks to +Z. */
export function clayStove(): THREE.Group {
  const group = new THREE.Group();
  const clay = new THREE.MeshStandardMaterial({ color: CLAY, roughness: 1, side: THREE.DoubleSide });
  const soot = new THREE.MeshStandardMaterial({ color: "#1d1815", roughness: 1 });
  const metal = new THREE.MeshStandardMaterial({ color: METAL, roughness: 0.42, metalness: 0.75, side: THREE.DoubleSide });
  const add = (shape: THREE.BufferGeometry, look: THREE.Material, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(shape, look);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  // the wall is open in front, where the wood goes in
  const gap = 0.42;
  add(lathe(WALL, 30, gap, Math.PI * 2 - gap * 2), clay);
  const cut = new THREE.Shape(WALL.map(([r, y]) => new THREE.Vector2(r, y)));
  for (const s of [-1, 1]) add(new THREE.ShapeGeometry(cut).rotateY(s * gap - Math.PI / 2), clay);
  add(lathe([[0.262, 0.13], [0.25, 0.2], [0.215, 0.215], [0.18, 0.2], [0.183, 0.13], [0.262, 0.13]], 8, -gap, gap * 2), clay);
  add(new THREE.CircleGeometry(0.19, 20).rotateX(-Math.PI / 2), soot, 0, 0.012);
  for (let i = 0; i < 3; i++) {
    const way = (i / 3) * Math.PI * 2 + Math.PI;
    add(new THREE.SphereGeometry(0.045, 10, 8), clay, Math.sin(way) * 0.175, 0.222, Math.cos(way) * 0.175);
  }
  // a pot with a wide rim; one sees that there is nothing in it
  add(
    lathe([[0, 0.262], [0.1, 0.266], [0.165, 0.31], [0.18, 0.365], [0.158, 0.42], [0.15, 0.435], [0.178, 0.452],
      [0.176, 0.456], [0.146, 0.438], [0.153, 0.42], [0.174, 0.365], [0.16, 0.313], [0.1, 0.272], [0, 0.268]], 32),
    metal, 0, -0.04,
  );
  // its lid lies beside it
  const lid = add(lathe([[0, 0.045], [0.018, 0.042], [0.02, 0.028], [0.09, 0.022], [0.165, 0.004], [0.17, 0]], 28), metal, 0.42, 0.005, 0.12);
  lid.rotation.z = 0.02;
  // cold ash in front
  const ash = new THREE.MeshStandardMaterial({ color: "#5c5650", roughness: 1 });
  add(new THREE.SphereGeometry(0.13, 16, 8).scale(1.1, 0.13, 0.8), ash, 0.02, 0, 0.27);
  return group;
}
