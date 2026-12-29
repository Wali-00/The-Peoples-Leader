import { useEffect, useMemo, useRef } from "react";
import type { Game } from "../../engine/Game";
import type { Cycling } from "../../game/Cycling";
import type { VillageLife } from "../../game/VillageLife";
import { WayFinder, lengthOf } from "../../game/WayFinder";
import { type Sign, useGuide } from "../../game/guideStore";
import { stepOf, useMissions } from "../../game/missionStore";
import { GUESTS } from "../../game/missions/guests";
import { MISSIONS } from "../../game/missions/missions";
import { bangla } from "../../game/styles";
import type { ValopurWorld } from "../../world/valopur/ValopurWorld";
import { SCALE, drawMap, onMap } from "../../world/valopur/mapPicture";
import { LANDMARKS } from "../../world/valopur/places";
import { type Point, SHEET } from "../../world/valopur/plan";
import { useUi } from "../uiStore";

/** Diameter on the screen, and pixels for one metre there. */
const SIZE = 196;
const ZOOM = 1.75;
/** So near he has arrived. */
const ARRIVED = 5;
const CYCLE = { name: "শান্তর সাইকেল", icon: "🚲" };
/** Where the mission goes on, with its letter. */
const signsNow = (): Sign[] => {
  const { signs } = useGuide.getState();
  if (signs) return signs;
  const state = useMissions.getState();
  const step = stepOf(state);
  if (!step) return [];
  const { letter } = MISSIONS[state.now];
  if (!step.guests) return [{ letter, at: step.at, place: step.place }];
  // several people wait for him
  return GUESTS.filter(({ id }) => !state.invited.includes(id)).map(({ at, place }) => ({ letter, at, place }));
};
const FONT = '600 13px "Hind Siliguri", sans-serif';

interface Props {
  game: Game;
  world: ValopurWorld;
  life: VillageLife;
  /** The big map is open. */
  open: boolean;
  onOpen: (open: boolean) => void;
}

/**
 * The small round map in the corner: it turns with the camera, shows the places of the
 * village and the way to the target. A click (or M) opens the whole map, where the
 * player can choose a place to go to.
 */
export function MiniMap({ game, world, life, open, onOpen }: Props) {
  const round = useRef<HTMLCanvasElement>(null);
  const label = useRef<HTMLDivElement>(null);
  const target = useGuide((s) => s.target);
  const picture = useMemo(() => drawMap(world.mapParts()), [world]);
  const ways = useMemo(() => new WayFinder(world, game.world), [world, game]);

  useEffect(() => {
    const canvas = round.current!;
    const sharp = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = canvas.height = SIZE * sharp;
    const c = canvas.getContext("2d")!;
    let request = 0;
    let last = 0;
    let way: Point[] = [];
    let wayAge = Infinity;
    let from: Point = [Infinity, 0];
    const draw = (now: number) => {
      request = requestAnimationFrame(draw);
      if (now - last < 32 || !game.hero) return;
      wayAge += now - last;
      last = now;
      const { x, z } = game.hero.root.position;
      const moved = Math.hypot(x - from[0], z - from[1]) > 1;
      if (target && wayAge > 900 && moved) {
        from = [x, z];
        way = ways.find(from, target.at);
        wayAge = 0;
        const metres = lengthOf(way);
        if (Math.hypot(target.at[0] - x, target.at[1] - z) < ARRIVED) {
          useGuide.getState().stop();
          useUi.getState().showToast(`${target.name}: পৌঁছে গেছ`);
          return;
        }
        if (label.current)
          label.current.textContent = `${target.name} · ${bangla(Math.round(metres / 5) * 5)} মিটার`;
      }
      c.setTransform(sharp, 0, 0, sharp, 0, 0);
      drawRound(c, picture, x, z, game, life.cycling, target?.at ?? null, way, signsNow());
    };
    request = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(request);
  }, [game, life, picture, target, ways]);

  return (
    <>
      <div className={target ? "minimap leading" : "minimap"}>
        <canvas ref={round} onClick={() => onOpen(true)} />
        <kbd>M</kbd>
        {target && <div ref={label} className="minimap-target" />}
      </div>
      {open && (
        <BigMap
          game={game}
          cycling={life.cycling}
          picture={picture}
          ways={ways}
          onClose={() => onOpen(false)}
        />
      )}
    </>
  );
}

function drawRound(
  c: CanvasRenderingContext2D,
  picture: HTMLCanvasElement,
  x: number,
  z: number,
  game: Game,
  cycling: Cycling,
  target: Point | null,
  way: Point[],
  signs: Sign[],
): void {
  const half = SIZE / 2;
  const { yaw } = game.cameraRig;
  c.clearRect(0, 0, SIZE, SIZE);
  c.save();
  c.beginPath();
  c.arc(half, half, half - 5, 0, 7);
  c.clip();
  c.fillStyle = "#8fae63";
  c.fillRect(0, 0, SIZE, SIZE);
  c.translate(half, half);
  // what the camera looks at is at the top
  c.rotate(yaw);
  c.scale(ZOOM, ZOOM);
  c.save();
  const [px, pz] = onMap(x, z);
  c.scale(1 / SCALE, 1 / SCALE);
  c.drawImage(picture, -px, -pz);
  c.restore();
  if (target && way.length > 1) {
    for (const [color, wide] of [
      ["rgba(70,10,0,0.75)", 3.4],
      ["#ff5a36", 2],
    ] as const) {
      c.strokeStyle = color;
      c.lineWidth = wide;
      c.lineJoin = c.lineCap = "round";
      c.beginPath();
      way.forEach(([a, b], i) =>
        i ? c.lineTo(a - x, b - z) : c.moveTo(a - x, b - z),
      );
      c.stroke();
    }
  }
  c.restore();

  /** From the village to the round map; what lies outside sticks to its edge. */
  const place = ([a, b]: Point): { at: Point; outside: boolean } => {
    const dx = (a - x) * ZOOM;
    const dz = (b - z) * ZOOM;
    let u = dx * Math.cos(yaw) - dz * Math.sin(yaw);
    let v = dx * Math.sin(yaw) + dz * Math.cos(yaw);
    const far = Math.hypot(u, v);
    const edge = half - 17;
    const outside = far > edge;
    if (outside) [u, v] = [(u / far) * edge, (v / far) * edge];
    return { at: [half + u, half + v], outside };
  };
  c.textAlign = "center";
  c.textBaseline = "middle";
  for (const { icon, door } of LANDMARKS) {
    const { at, outside } = place(door);
    if (outside) continue;
    disc(c, at, 9, "rgba(22,18,12,0.82)", "rgba(243,212,138,0.8)");
    c.font = "11px sans-serif";
    c.fillText(icon, at[0], at[1] + 1);
  }
  if (target) {
    const { at } = place(target);
    const beat = 1 + 0.16 * Math.sin(performance.now() / 180);
    disc(c, at, 11 * beat, "rgba(255,60,30,0.35)", "rgba(255,90,54,0.9)");
    disc(c, at, 5, "#ff3a1e", "#fff");
  }
  // his bicycle, also when it stands far away
  if (!cycling.busy) {
    const { at } = place([cycling.middle.x, cycling.middle.z]);
    disc(c, at, 10.5, "#0f5a3f", "#ffe08a");
    c.font = "13px sans-serif";
    c.fillText(CYCLE.icon, at[0], at[1] + 1);
  }
  // the letter of the mission is always to be seen, at the edge if it is far away
  for (const sign of signs) {
    const { at } = place(sign.at);
    disc(c, at, 11.5, "#c2170d", "#ffe2a8");
    c.font = '700 14px "Hind Siliguri", sans-serif';
    c.fillText(sign.letter, at[0], at[1] + 1.5);
  }
  // Shanto himself
  const turn = game.hero!.root.rotation.y;
  c.save();
  c.translate(half, half);
  c.rotate(Math.PI - turn + yaw);
  c.beginPath();
  c.moveTo(0, -10);
  c.lineTo(7, 8);
  c.lineTo(0, 4);
  c.lineTo(-7, 8);
  c.closePath();
  c.fillStyle = "#fff";
  c.strokeStyle = "#1a5fb4";
  c.lineWidth = 2.5;
  c.stroke();
  c.fill();
  c.restore();
  // the ring, with the north
  c.strokeStyle = "rgba(20,16,10,0.9)";
  c.lineWidth = 6;
  c.beginPath();
  c.arc(half, half, half - 4, 0, 7);
  c.stroke();
  c.strokeStyle = "#d9b667";
  c.lineWidth = 2;
  c.beginPath();
  c.arc(half, half, half - 4, 0, 7);
  c.stroke();
  const north: Point = [half + Math.sin(yaw) * (half - 13), half - Math.cos(yaw) * (half - 13)];
  disc(c, north, 8.5, "#b3261e", "#ffe2a8");
  c.fillStyle = "#fff";
  c.font = '700 11px "Hind Siliguri", sans-serif';
  c.fillText("উ", north[0], north[1] + 1);
}

function disc(
  c: CanvasRenderingContext2D,
  [x, y]: Point,
  radius: number,
  fill: string,
  line: string,
): void {
  c.beginPath();
  c.arc(x, y, radius, 0, 7);
  c.fillStyle = fill;
  c.fill();
  c.strokeStyle = line;
  c.lineWidth = 1.4;
  c.stroke();
  c.fillStyle = "#fff";
}

/** The whole village. A click on a place shows the way there. */
function BigMap({
  game,
  cycling,
  picture,
  ways,
  onClose,
}: {
  game: Game;
  cycling: Cycling;
  picture: HTMLCanvasElement;
  ways: WayFinder;
  onClose: () => void;
}) {
  const sheet = useRef<HTMLCanvasElement>(null);
  const { target, lead, stop } = useGuide();

  useEffect(() => {
    const canvas = sheet.current!;
    canvas.width = picture.width;
    canvas.height = picture.height;
    const c = canvas.getContext("2d")!;
    c.drawImage(picture, 0, 0);
    const { position, rotation } = game.hero!.root;
    const from: Point = [position.x, position.z];
    if (target) {
      c.lineJoin = c.lineCap = "round";
      for (const [color, wide] of [
        ["rgba(70,10,0,0.75)", 13],
        ["#ff5a36", 7],
      ] as const) {
        c.strokeStyle = color;
        c.lineWidth = wide;
        c.beginPath();
        ways.find(from, target.at).forEach(([x, z], i) =>
          i ? c.lineTo(...onMap(x, z)) : c.moveTo(...onMap(x, z)),
        );
        c.stroke();
      }
    }
    c.save();
    c.translate(...onMap(...from));
    c.rotate(Math.PI - rotation.y);
    c.scale(2.3, 2.3);
    c.beginPath();
    c.moveTo(0, -10);
    c.lineTo(7, 8);
    c.lineTo(0, 4);
    c.lineTo(-7, 8);
    c.closePath();
    c.strokeStyle = "#1a5fb4";
    c.lineWidth = 3;
    c.fillStyle = "#fff";
    c.stroke();
    c.fill();
    c.restore();
  }, [game, picture, target, ways]);

  const wide = SHEET[2] - SHEET[0];
  const high = SHEET[3] - SHEET[1];
  const { middle } = cycling;
  const places = LANDMARKS.map(({ id, name, icon, door, label = door }) => ({
    name,
    icon,
    label,
    go: () => lead(id),
  }));
  if (!cycling.busy)
    places.push({
      ...CYCLE,
      label: [middle.x, middle.z],
      go: () => lead({ ...CYCLE, at: [middle.x, middle.z] }),
    });
  const signs = signsNow();
  const spot = ([x, z]: Point) => ({
    left: `${((x - SHEET[0]) / wide) * 100}%`,
    top: `${((z - SHEET[1]) / high) * 100}%`,
  });
  return (
    <div className="big-map" onClick={onClose}>
      <div
        className="big-map-sheet"
        style={{ aspectRatio: `${wide} / ${high}` }}
        onClick={(e) => e.stopPropagation()}
      >
        <canvas ref={sheet} />
        {places.map(({ name, icon, label, go }) => {
          const on = target?.name === name;
          return (
            <button
              key={name}
              className={`place${on ? " on" : ""}${name === CYCLE.name ? " cycle" : ""}`}
              style={{ ...spot(label), font: FONT }}
              onClick={() => (on ? stop() : go())}
            >
              <i>{icon}</i>
              {name}
            </button>
          );
        })}
        {signs.map((sign) => (
          <button
            key={sign.place}
            className="mission-letter on-map"
            style={spot(sign.at)}
            title={sign.place}
            onClick={() => lead({ name: sign.place, icon: sign.letter, at: sign.at })}
          >
            {sign.letter}
          </button>
        ))}
        <h2>ভালোপুর</h2>
        <p>
          {target
            ? `${target.name} যাওয়ার রাস্তা দেখানো হচ্ছে`
            : "যেখানে যেতে চাও সেখানে ক্লিক করো"}
        </p>
        <button className="big-map-close" onClick={onClose}>
          ফিরে যাও
        </button>
      </div>
    </div>
  );
}
