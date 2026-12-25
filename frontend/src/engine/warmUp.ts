import * as THREE from "three";

/** Milliseconds of work before the browser may draw the loading bar again. */
const SLICE = 40;

/** Waits until the browser has drawn something, e.g. the loading bar. */
export function nextPicture(): Promise<void> {
  return new Promise((done) => {
    // a hidden tab draws nothing; then the timer goes on
    const timer = setTimeout(done, 120);
    requestAnimationFrame(() => {
      clearTimeout(timer);
      setTimeout(done, 0);
    });
  });
}

/** Sends every picture of the scene to the graphics card, a few at a time. */
export async function uploadPictures(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  show: (part: number) => void,
): Promise<void> {
  const pictures = new Set<THREE.Texture>();
  scene.traverse((o) => {
    const { material } = o as THREE.Mesh;
    if (!material) return;
    for (const one of Array.isArray(material) ? material : [material])
      for (const value of Object.values(one))
        if (value instanceof THREE.Texture && value.image) pictures.add(value);
  });
  let done = 0;
  let since = performance.now();
  for (const picture of pictures) {
    renderer.initTexture(picture);
    done++;
    if (performance.now() - since < SLICE) continue;
    show(done / pictures.size);
    await nextPicture();
    since = performance.now();
  }
  show(1);
}

/**
 * Draws really everything once, also what is hidden or behind the camera, very small
 * into a corner. Afterwards every shape is on the graphics card and every shader ready.
 */
export function drawEverything(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  canvas: THREE.WebGLRenderTarget | null,
): void {
  const before: { o: THREE.Object3D; visible: boolean; culled: boolean }[] = [];
  const look = (o: THREE.Object3D, seen: boolean) => {
    const shown = seen && o.visible;
    before.push({ o, visible: o.visible, culled: o.frustumCulled });
    for (const child of o.children) look(child, shown);
    // another number of lamps would need other shaders
    o.visible = (o as THREE.Light).isLight ? shown : true;
    o.frustumCulled = false;
  };
  look(scene, true);
  const view = renderer.getViewport(new THREE.Vector4());
  const whole = canvas?.viewport.clone();
  canvas?.viewport.set(0, 0, 8, 8);
  renderer.setRenderTarget(canvas);
  renderer.setViewport(0, 0, 8, 8);
  renderer.render(scene, camera);
  renderer.setViewport(view);
  if (whole) canvas?.viewport.copy(whole);
  for (const { o, visible, culled } of before) {
    o.visible = visible;
    o.frustumCulled = culled;
  }
}
