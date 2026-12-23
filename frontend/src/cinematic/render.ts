import { createRenderer } from "../engine/createRenderer";
import { OpeningScene } from "./OpeningScene";

/**
 * Development page (film.html): turns the opening scene into video frames.
 * tools/render-film.mjs opens this page and asks for one frame at a time.
 * The finished game only plays the video, so none of this is in the build.
 */
const FPS = 30;

const renderer = createRenderer(true, true);
renderer.shadowMap.enabled = true;
document.body.append(renderer.domElement);

const film = await OpeningScene.create(renderer, 1);
film.sun.shadow.mapSize.set(4096, 4096);
let frame = -1;
const canvas = document.createElement("canvas");
const ink = canvas.getContext("2d")!;

const api = {
  frames: Math.round(OpeningScene.LENGTH * FPS),
  steps: film.steps,
  setSize(width: number, height: number) {
    renderer.setSize(width, height);
    canvas.width = width;
    canvas.height = height;
    film.camera.aspect = width / height;
  },
  /** Draws a frame and returns it as a JPEG. Frames must be asked for in order. */
  render(wanted: number): string {
    while (frame < wanted) {
      frame++;
      film.step(1 / FPS, canvas.height);
    }
    if (film.black < 1) {
      renderer.render(film.scene, film.camera);
      ink.drawImage(renderer.domElement, 0, 0);
    }
    if (film.black > 0) {
      ink.fillStyle = `rgba(0,0,0,${film.black})`;
      ink.fillRect(0, 0, canvas.width, canvas.height);
    }
    return canvas.toDataURL("image/jpeg", 0.95);
  },
};
export type FilmApi = typeof api;
(window as unknown as { film: FilmApi }).film = api;
