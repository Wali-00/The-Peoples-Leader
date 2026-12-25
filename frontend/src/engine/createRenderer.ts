import * as THREE from "three";

/**
 * The renderer used by both the game and the opening film, so they look the same.
 * The canvas has no transparency: soft leaf edges would otherwise let the web page
 * shine through and make the fields too bright.
 */
export function createRenderer(
  antialias: boolean,
  preserveDrawingBuffer = false,
): THREE.WebGLRenderer {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("webgl2", {
    alpha: false,
    antialias,
    preserveDrawingBuffer,
    powerPreference: "high-performance",
  });
  if (!context) throw new Error("WebGL 2 is not available in this browser");
  const renderer = new THREE.WebGLRenderer({ canvas, context, antialias });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  return renderer;
}
