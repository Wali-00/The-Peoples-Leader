import * as THREE from "three";

/** From one wave to the next, and half the height of a wave, in metres. */
const WAVE = 0.076;
const HIGH = 0.011;

/** A sheet of corrugated iron, flat on the ground, its waves along z. rows = so finely it can be bent. */
export function tinSheet(wide: number, long: number, rows = 6): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(wide, long, 60, rows).rotateX(-Math.PI / 2);
  const { position } = g.attributes;
  for (let i = 0; i < position.count; i++) position.setY(i, Math.sin((position.getX(i) / WAVE) * Math.PI * 2) * HIGH);
  g.computeVertexNormals();
  // the material of the bazaar takes a tint from every corner
  g.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(position.count * 3).fill(0.85), 3));
  return g;
}

/** A hammer has hit the sheet beside the nail: it is pressed in there, x and z as the sheet sees them. */
export function dent(sheet: THREE.BufferGeometry, x: number, z: number, deep = 0.022, wide = 0.07): void {
  const { position } = sheet.attributes;
  for (let i = 0; i < position.count; i++) {
    const away = Math.hypot(position.getX(i) - x, position.getZ(i) - z) / wide;
    if (away < 3) position.setY(i, position.getY(i) - deep * Math.exp(-away * away));
  }
  position.needsUpdate = true;
  sheet.computeVertexNormals();
}

/** How each kind of tin looks: rusty, dull or bright. New sheets have no picture of rust. */
const LOOKS = [
  { color: "#a5735a", roughness: 0.85, metalness: 0.25, old: true },
  { color: "#a9b0b3", roughness: 0.52, metalness: 0.4, old: false },
  { color: "#ccd5d9", roughness: 0.34, metalness: 0.62, old: false },
];

/** The same material in another colour. Both sides of a sheet can be seen. */
export function tinted(source: THREE.Material, color: THREE.ColorRepresentation): THREE.MeshStandardMaterial {
  const material = (source as THREE.MeshStandardMaterial).clone();
  material.color.set(color);
  material.side = THREE.DoubleSide;
  material.onBeforeCompile = source.onBeforeCompile;
  material.customProgramCacheKey = source.customProgramCacheKey;
  return material;
}

/** Under a sheet it is dark: no light of the sky comes to its lower side. */
function shadeBelow(material: THREE.Material): void {
  const { onBeforeCompile } = material;
  const key = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    onBeforeCompile.call(material, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      "if (!gl_FrontFacing) outgoingLight *= 0.2;\n#include <opaque_fragment>",
    );
  };
  material.customProgramCacheKey = () => `below|${key}`;
}

/** Old, ordinary and good tin, made from the tin of the bazaar. */
export function tinKinds(source: THREE.Material): THREE.MeshStandardMaterial[] {
  return LOOKS.map(({ color, roughness, metalness, old }) => {
    const material = old ? tinted(source, color) : new THREE.MeshStandardMaterial({ color, vertexColors: true, side: THREE.DoubleSide });
    Object.assign(material, { roughness, metalness });
    shadeBelow(material);
    return material;
  });
}
