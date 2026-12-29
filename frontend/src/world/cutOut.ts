import * as THREE from "three";

const vec = ({ x, y, z }: THREE.Vector3) => `vec3(${[x, y, z].map((n) => n.toFixed(3)).join(", ")})`;

/**
 * Leaves out everything of a mesh that lies in a box of the world, also its shadow, so that
 * light falls through. open = 1: the part is gone, 0: the mesh is whole again.
 */
export function cutOut(mesh: THREE.Mesh, { min, max }: THREE.Box3, open: { value: number }): void {
  const cut = (shader: Parameters<THREE.Material["onBeforeCompile"]>[0]) => {
    shader.uniforms.uCutOpen = open;
    shader.vertexShader = shader.vertexShader
      .replace("void main() {", "varying vec3 vCutAt;\nvoid main() {")
      .replace("#include <project_vertex>", "#include <project_vertex>\n  vCutAt = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    shader.fragmentShader = shader.fragmentShader.replace(
      "void main() {",
      /* glsl */ `varying vec3 vCutAt;
      uniform float uCutOpen;
      void main() {
        if (uCutOpen > 0.5 && all(greaterThan(vCutAt, ${vec(min)})) && all(lessThan(vCutAt, ${vec(max)}))) discard;`,
    );
  };
  const place = `${vec(min)}${vec(max)}`;
  const material = mesh.material as THREE.Material;
  const { onBeforeCompile } = material;
  const key = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    onBeforeCompile.call(material, shader, renderer);
    cut(shader);
  };
  material.customProgramCacheKey = () => `cut|${place}|${key}`;
  const shadow = new THREE.MeshDepthMaterial();
  shadow.onBeforeCompile = cut;
  shadow.customProgramCacheKey = () => `cut|${place}`;
  mesh.customDepthMaterial = shadow;
}
