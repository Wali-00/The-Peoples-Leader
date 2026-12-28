import * as THREE from "three";
import type { Game } from "../../engine/Game";
import { Enemy } from "../../entities/Enemy";
import type { Side } from "../../entities/pose";
import type { CampFire } from "../../world/props/CampFire";
import type { ValopurWorld } from "../../world/valopur/ValopurWorld";
import { GOONS } from "../openingFight";
import { type Story, wait } from "../story";
import { Crew, type Place, type Rough } from "./Crew";
import { axes, elbowOut, eyesOf } from "./body";

/** One of the men at the fire. */
interface Man extends Rough {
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

/** The four men who sit at the camp fire behind the school. */
export class DenCrew extends Crew {
  readonly men: Enemy[] = MEN.map(({ options }) => new Enemy(options));
  private readonly fire: CampFire;
  private readonly sticks: THREE.Group[] = [];
  /** Those who still sit. */
  private readonly sitting = new Set<Enemy>();
  private time = 0;
  private readonly between = new THREE.Vector3();

  constructor(game: Game, world: ValopurWorld, fire: CampFire) {
    super(game, world);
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

  protected get people(): Enemy[] {
    return this.men;
  }

  protected bringAll(): Promise<void>[] {
    return this.men.map(async (man, i) => {
      await this.bring(man, ["sit", "kick"], MEN[i].dye);
      man.nature = MEN[i].temper;
    });
  }

  protected arrived(): void {
    if (this.here.size > 0) this.sit();
  }

  get boss(): Enemy {
    return this.men[0];
  }

  get second(): Enemy {
    return this.men[1];
  }

  /** They are at the fire now, or have gone away. */
  show(on: boolean): void {
    for (const man of this.men) {
      if (on) this.here.add(man);
      else this.here.delete(man);
    }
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
  standUp(places: Place[]): void {
    this.sitting.clear();
    this.men.forEach((man, i) => this.stand(man, places[i]));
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
    at.lerp(pose.worldPosition("RightHandMiddle2", this.between), 0.5);
    const hand = pose.handAxes("Right");
    const out = hand.palm.multiplyScalar(-1).addScaledVector(hand.fingers, 0.25);
    stick.lookAt(this.between.copy(at).add(out));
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
