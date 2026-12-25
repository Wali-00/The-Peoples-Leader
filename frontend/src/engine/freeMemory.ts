import * as THREE from "three";

/** Gives back the memory of a thing: its shapes, its materials and their pictures. */
export function freeMemory(thing: THREE.Object3D): void {
  thing.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry.dispose();
    // a mesh has one material or a list of them
    for (const m of [mesh.material].flat() as THREE.MeshStandardMaterial[]) {
      m.map?.dispose();
      m.dispose();
    }
  });
}
