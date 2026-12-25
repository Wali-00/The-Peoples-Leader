import * as THREE from "three";

/**
 * Makes a person cheap to draw. The models come as about twenty pieces (two soles, four
 * straps, trousers, shirt...), each with its own skeleton. Here the pieces that look the
 * same become one, and all of them share a single skeleton.
 * Call once on a downloaded model, before it is copied.
 */
export function mergeSkin(model: THREE.Object3D): void {
  const groups = new Map<string, THREE.SkinnedMesh[]>();
  const all = skinned(model);
  if (all.length === 0) return;
  const { skeleton } = all[0];
  for (const mesh of all) {
    if (!sameBones(mesh.skeleton, skeleton)) return; // two bodies: leave them alone
    const key = [
      (mesh.material as THREE.Material).uuid,
      Object.keys(mesh.geometry.attributes).sort(),
      Object.keys(mesh.morphTargetDictionary ?? {}),
    ].join("|");
    groups.set(key, [...(groups.get(key) ?? []), mesh]);
  }
  for (const group of groups.values()) {
    const [first, ...others] = group;
    first.geometry = join(group, skeleton);
    first.bind(skeleton, first.bindMatrix);
    for (const mesh of others) mesh.removeFromParent();
  }
}

/** After copying a model: all pieces with equal skeletons get the same one. */
export function shareSkeleton(model: THREE.Object3D): void {
  const known: THREE.Skeleton[] = [];
  for (const mesh of skinned(model)) {
    const own = mesh.skeleton;
    const same = known.find((s) => sameBones(s, own) && sameRest(s, own));
    if (same) mesh.bind(same, mesh.bindMatrix);
    else known.push(own);
  }
}

function skinned(model: THREE.Object3D): THREE.SkinnedMesh[] {
  const found: THREE.SkinnedMesh[] = [];
  model.traverse((o) => {
    if ((o as THREE.SkinnedMesh).isSkinnedMesh)
      found.push(o as THREE.SkinnedMesh);
  });
  return found;
}

function sameBones(a: THREE.Skeleton, b: THREE.Skeleton): boolean {
  return (
    a.bones.length === b.bones.length && a.bones.every((bone, i) => bone === b.bones[i])
  );
}

function sameRest(a: THREE.Skeleton, b: THREE.Skeleton): boolean {
  return a.boneInverses.every((m, i) => {
    const other = b.boneInverses[i].elements;
    return m.elements.every((e, k) => Math.abs(e - other[k]) < 1e-6);
  });
}

/** One geometry out of several, all measured in the space of `skeleton`. */
function join(
  meshes: THREE.SkinnedMesh[],
  skeleton: THREE.Skeleton,
): THREE.BufferGeometry {
  const joined = new THREE.BufferGeometry();
  const count = sum(meshes.map((m) => m.geometry.attributes.position.count));
  // small files store every piece in its own scale; this leads back to the common one
  const moves = meshes.map((m) =>
    skeleton.boneInverses[0].clone().invert().multiply(m.skeleton.boneInverses[0]),
  );
  const p = new THREE.Vector3();
  const collect = (
    pick: (g: THREE.BufferGeometry) => THREE.BufferAttribute,
    name: string,
    relative = false,
  ) => {
    const { itemSize } = pick(meshes[0].geometry);
    const bytes = name.startsWith("skin");
    const Kind = bytes ? Uint8Array : Float32Array;
    const attribute = new THREE.BufferAttribute(
      new Kind(count * itemSize),
      itemSize,
      name === "skinWeight",
    );
    let at = 0;
    meshes.forEach((mesh, n) => {
      const from = pick(mesh.geometry);
      const size = relative ? moves[n].getMaxScaleOnAxis() : 1;
      for (let i = 0; i < from.count; i++, at++) {
        if (name === "position") {
          p.fromBufferAttribute(from, i);
          if (relative) p.multiplyScalar(size);
          else p.applyMatrix4(moves[n]);
          attribute.setXYZ(at, p.x, p.y, p.z);
        } else
          for (let k = 0; k < itemSize; k++)
            attribute.setComponent(at, k, from.getComponent(i, k));
      }
    });
    return attribute;
  };

  const { attributes, morphAttributes, morphTargetsRelative } = meshes[0].geometry;
  for (const name of Object.keys(attributes))
    joined.setAttribute(
      name,
      collect((g) => g.attributes[name] as THREE.BufferAttribute, name),
    );
  for (const name of ["position", "normal"] as const)
    if (morphAttributes[name])
      joined.morphAttributes[name] = morphAttributes[name].map((_, i) =>
        collect(
          (g) => g.morphAttributes[name]![i] as THREE.BufferAttribute,
          name,
          morphTargetsRelative,
        ),
      );
  joined.morphTargetsRelative = morphTargetsRelative;

  const index: number[] = [];
  let start = 0;
  for (const { geometry } of meshes) {
    const own = geometry.index!;
    for (let i = 0; i < own.count; i++) index.push(own.getX(i) + start);
    start += geometry.attributes.position.count;
  }
  joined.setIndex(index);
  return joined;
}

function sum(numbers: number[]): number {
  return numbers.reduce((a, b) => a + b, 0);
}
