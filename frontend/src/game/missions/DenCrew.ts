import * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Side } from "../../entities/pose";
import { Enemy, type Temper } from "../../entities/Enemy";
import type { FighterOptions } from "../../entities/Fighter";
import type { CampFire } from "../../world/props/CampFire";
import type { ValopurWorld } from "../../world/valopur/ValopurWorld";
import type { Point } from "../../world/valopur/plan";
import { GOONS } from "../openingFight";
import { type Story, wait } from "../story";
import { axes, elbowOut, eyesOf } from "./body";

/** One of the men at the fire. */
interface Man {
  options: FighterOptions;
  temper: Temper;
  /** Other clothes than the men of Moti Sardar wear: the name of a material, and its tint. */
  dye: Record<string, string>;
  /** He has something to smoke; the others warm their hands. */
  smokes: boolean;
}

/** Raju, who speaks for all, Babu, and two more. Their blows take more life than usual. */
const MEN: Man[] = [
  {
    options: { ...GOONS.goon6, maxHealth: 70, death: "backward" },
    temper: { strength: 1.2, pause: [2.9, 2.4], kicks: 0.15, blocks: 0.22 },
    dye: { shirt: "#5a3a34" },
    smokes: true,
  },
  {
    options: { ...GOONS.goon3, maxHealth: 50, death: "headshot" },
    temper: { strength: 1.1, pause: [3, 2.5], kicks: 0.05, blocks: 0.14 },
    dye: { shirt: "#3f5a4a" },
    smokes: false,
  },
  {
    options: { ...GOONS.goon4, maxHealth: 45, death: "front" },
    temper: { strength: 1.05, pause: [3.1, 2.6], kicks: 0.03, blocks: 0.11 },
    dye: { shirt: "#8a8f98", lungi: "#6d7f9a" },
    smokes: true,
  },
  {
    options: { ...GOONS.goon5, prop: undefined, maxHealth: 55, death: "forward" },
    temper: { strength: 1.1, pause: [3, 2.5], kicks: 0.08, blocks: 0.16 },
    dye: { shirt: "#7a6a3c", lungi: "#8c4a42" },
    smokes: false,
  },
];

/** From the seat he stands up so far ahead. */
const AHEAD = 0.43;
/** From here on they are not drawn. */
const SEEN = 90;

/** The four men who sit at the camp fire behind the school. */
export class DenCrew {
  readonly men: Enemy[] = MEN.map(({ options }) => new Enemy(options));
  private readonly game: Game;
  private readonly world: ValopurWorld;
  private loading: Promise<void> | null = null;
  private ready = false;
  private readonly fire: CampFire;
  private readonly sticks: THREE.Group[] = [];
  /** Those who still sit. */
  private readonly sitting = new Set<Enemy>();
  private here = false;
  private time = 0;
  private readonly tmp = new THREE.Vector3();

  constructor(game: Game, world: ValopurWorld, fire: CampFire) {
    this.game = game;
    this.world = world;
    this.fire = fire;
    MEN.forEach(({ smokes }, i) => {
      if (!smokes) return;
      const stick = cigarette();
      stick.userData.man = i;
      stick.visible = false;
      this.sticks.push(stick);
      game.scene.add(stick);
    });
  }

  /** Loads the men, only once; nobody sees them before `show`. */
  load(): Promise<void> {
    this.loading ??= Promise.all(this.men.map((man, i) => this.bring(man, i))).then(() => {
      this.ready = true;
      this.show(this.here);
    });
    return this.loading;
  }

  private async bring(man: Enemy, i: number): Promise<void> {
    const { game, world, fire } = this;
    const { at, turn } = fire.seat(i);
    man.resting = true;
    man.root.visible = false;
    await game.addEnemy(man, at, turn, ["sit", "kick"]);
    man.nature = MEN[i].temper;
    dye(man, MEN[i].dye);
    world.air.follow(man.root);
    world.lightBy(man.root);
  }

  get boss(): Enemy {
    return this.men[0];
  }

  get second(): Enemy {
    return this.men[1];
  }

  /** They are at the fire now, or have gone away. */
  show(on: boolean): void {
    this.here = on;
    if (!this.ready) return;
    if (on) this.sit();
    else for (const stick of this.sticks) stick.visible = false;
    this.hideFar();
  }

  /** All four are alive again and sit round the fire. */
  sit(): void {
    this.men.forEach((man, i) => {
      const { at, turn } = this.fire.seat(i);
      man.reset();
      man.setOrders("film");
      this.put(man, [at.x, at.z], turn);
      man.play("sit", 0);
      man.setAnimationTime(i * 1.7);
      this.sitting.add(man);
    });
  }

  put(man: Enemy, [x, z]: Point, turned: number): void {
    man.root.position.set(x, this.game.groundAt(x, z), z);
    man.root.rotation.set(0, turned, 0);
    man.going = 0;
  }

  /** He lies on the ground as he has fallen, with the middle of his body at this place. */
  lay(man: Enemy, [x, z]: Point, turned: number): void {
    this.put(man, [x, z], turned);
    man.root.updateMatrixWorld(true);
    const hips = man.pose.worldPosition("Hips", this.tmp);
    man.root.position.x += x - hips.x;
    man.root.position.z += z - hips.z;
  }

  /** He sits up a little and leans on one hand; he cannot stand any more. */
  prop(man: Enemy, at: Point, turned: number, moment: number): void {
    this.put(man, at, turned);
    man.play("getup", 0, true, true);
    man.setAnimationTime(moment);
    man.setAnimationSpeed(0);
  }

  /** He gets up from his seat. */
  *rise(man: Enemy, seconds = 0.8): Story {
    this.sitting.delete(man);
    const from = man.root.position.clone();
    const { ahead } = axes(man.root.rotation.y);
    man.play("idle", seconds * 0.9);
    man.setAnimationSpeed(1);
    for (let t = 0; t < seconds; t += yield)
      man.root.position.copy(from).addScaledVector(ahead, AHEAD * THREE.MathUtils.smootherstep(t / seconds, 0, 1));
    yield* wait(0);
  }

  /** Behind a cut: all of them stand. */
  stand(places: [x: number, z: number, turned: number][]): void {
    this.men.forEach((man, i) => {
      this.sitting.delete(man);
      man.play("idle", 0);
      man.setAnimationSpeed(1);
      const [x, z, turned] = places[i];
      this.put(man, [x, z], turned);
    });
  }

  /** Every frame: who is far away or behind the camera needs no work. */
  hideFar(): void {
    const { camera } = this.game;
    if (!this.ready) return;
    for (const man of this.men) {
      const seen = this.here && camera.position.distanceTo(man.root.position) < SEEN;
      man.root.visible = seen;
      man.resting = !seen;
    }
  }

  /** After the animations: what they do with their hands while they sit. */
  finish(dt: number): void {
    this.time += dt;
    for (const stick of this.sticks) {
      const man = this.men[stick.userData.man as number];
      stick.visible = this.sitting.has(man) && !man.resting;
      if (stick.visible) this.smoke(man, stick, stick.userData.man as number);
    }
    this.men.forEach((man, i) => {
      if (this.sitting.has(man) && !man.resting && !MEN[i].smokes) this.warm(man, i);
    });
  }

  /** Now and then his hand goes to his mouth. */
  private smoke(man: Enemy, stick: THREE.Group, i: number): void {
    const { pose, root } = man;
    const phase = (this.time / 6.5 + i * 0.37) % 1;
    const { smoothstep } = THREE.MathUtils;
    const up = smoothstep(phase, 0.1, 0.24) * (1 - smoothstep(phase, 0.42, 0.56));
    const { ahead, right } = axes(root.rotation.y);
    const mouth = eyesOf(man).addScaledVector(ahead, 0.15).addScaledVector(right, 0.055);
    mouth.y -= 0.15;
    const knee = pose.worldPosition("RightLeg", new THREE.Vector3()).addScaledVector(ahead, -0.1);
    knee.y += 0.15;
    const wrist = knee.lerp(mouth, up);
    pose.reach("Right", wrist, elbowOut(man, "Right"), 1);
    const fingers = ahead.clone().multiplyScalar(1 - up).addScaledVector(right, -0.75 * up);
    fingers.y += 0.75 * up - 0.1;
    const palm = new THREE.Vector3(0, up - 1, 0).addScaledVector(ahead, -up).addScaledVector(right, -0.25);
    pose.aimHand("Right", { fingers, palm }, 1);
    pose.curlFingers("Right", 0.32, 1);
    // between the first two fingers
    const at = pose.worldPosition("RightHandIndex2", stick.position);
    at.lerp(pose.worldPosition("RightHandMiddle2", this.tmp), 0.5);
    const hand = pose.handAxes("Right");
    const out = hand.palm.multiplyScalar(-1).addScaledVector(hand.fingers, 0.25);
    stick.lookAt(this.tmp.copy(at).add(out));
    const ember = stick.children[1] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
    ember.material.emissiveIntensity = 1.5 + smoothstep(phase, 0.24, 0.3) * (1 - smoothstep(phase, 0.38, 0.44)) * 7;
  }

  /** Both hands are held towards the fire. */
  private warm(man: Enemy, i: number): void {
    const { pose, root } = man;
    const { ahead, right } = axes(root.rotation.y);
    const chest = pose.worldPosition("Spine2", new THREE.Vector3());
    const rub = Math.sin(this.time * 1.1 + i * 2) * 0.02;
    for (const side of ["Left", "Right"] as Side[]) {
      const s = side === "Left" ? -1 : 1;
      const wrist = chest.clone().addScaledVector(ahead, 0.36 + rub * s).addScaledVector(right, s * 0.13);
      wrist.y -= 0.1;
      pose.reach(side, wrist, elbowOut(man, side), 1);
      pose.aimHand(side, { fingers: ahead.clone().setY(0.55), palm: ahead.clone().setY(-0.7) }, 1);
      pose.curlFingers(side, 0.12, 1);
    }
  }

  dispose(): void {
    for (const stick of this.sticks)
      stick.traverse((o) => {
        const mesh = o as THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
        if (!mesh.isMesh) return;
        mesh.geometry.dispose();
        mesh.material.dispose();
      });
  }
}

/** His clothes get another colour; the pattern of the cloth stays. */
function dye(man: Enemy, colors: Record<string, string>): void {
  man.root.traverse((o) => {
    const mesh = o as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
    if (!mesh.isMesh || Array.isArray(mesh.material)) return;
    const color = colors[mesh.material.name];
    if (!color) return;
    mesh.material = mesh.material.clone();
    mesh.material.color.set(color).multiplyScalar(1.6);
  });
}

function cigarette(): THREE.Group {
  const stick = new THREE.Group();
  const paper = new THREE.MeshStandardMaterial({ color: "#cfc6b4", roughness: 1 });
  const ember = new THREE.MeshStandardMaterial({ color: "#2a1008", emissive: "#ff5a18" });
  const round = (r: number, long: number, z: number) =>
    new THREE.CylinderGeometry(r, r, long, 8).rotateX(Math.PI / 2).translate(0, 0, z);
  stick.add(
    new THREE.Mesh(round(0.0042, 0.062, 0.014), paper),
    new THREE.Mesh(round(0.0045, 0.006, 0.048), ember),
  );
  stick.userData.moves = true;
  return stick;
}
