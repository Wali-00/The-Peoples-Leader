import { createRenderer } from "../engine/createRenderer";
import { seededRandom } from "../world/layout";
import { ArrestScene } from "./ArrestScene";
import { OpeningScene } from "./OpeningScene";
import { ReleaseScene } from "./ReleaseScene";
import "@fontsource/hind-siliguri/600.css";

/**
 * Development page (film.html?film=opening, arrest or release): turns a scene into
 * video frames. tools/render-film.mjs opens this page and asks for one frame at a time.
 * The finished game only plays the videos, so none of this is in the build.
 */
const FPS = 30;

const renderer = createRenderer(true, true);
renderer.shadowMap.enabled = true;
document.body.append(renderer.domElement);

const wanted = new URLSearchParams(location.search).get("film");
const length =
  wanted === "arrest"
    ? ArrestScene.LENGTH
    : wanted === "release"
      ? ReleaseScene.LENGTH
      : OpeningScene.LENGTH;

async function openScene(): Promise<
  OpeningScene | ArrestScene | ReleaseScene
> {
  if (wanted === "arrest") return ArrestScene.create(renderer);
  if (wanted === "release") return ReleaseScene.create(renderer);
  const opening = await OpeningScene.create(renderer, 1);
  opening.sun.shadow.mapSize.set(4096, 4096);
  return opening;
}

const film = await openScene();
// Several browsers draw one film: everybody must blink at the same moment in each.
Math.random = seededRandom(7);

let frame = -1;
const canvas = document.createElement("canvas");
const ink = canvas.getContext("2d")!;

const api = {
  frames: Math.round(length * FPS),
  steps: film.steps,
  setSize(width: number, height: number) {
    renderer.setSize(width, height);
    canvas.width = width;
    canvas.height = height;
    film.camera.aspect = width / height;
  },
  /** Draws a frame and returns it as a JPEG. Frames must be asked for in order. */
  render(number: number): string {
    while (frame < number) {
      frame++;
      film.step(1 / FPS, canvas.height);
    }
    if (film.black < 1) {
      renderer.render(film.scene, film.camera);
      ink.drawImage(renderer.domElement, 0, 0);
    }
    if (film instanceof ReleaseScene)
      film.overlay(ink, canvas.width, canvas.height);
    else if (film.black > 0) {
      ink.fillStyle = `rgba(0,0,0,${film.black})`;
      ink.fillRect(0, 0, canvas.width, canvas.height);
    }
    return canvas.toDataURL("image/jpeg", 0.95);
  },
};
export type FilmApi = typeof api;
(window as unknown as { film: FilmApi }).film = api;
