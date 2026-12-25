import * as THREE from "three";
import type { Side } from "../entities/pose";
import { Character } from "../entities/Character";
import { Salon } from "../world/salon/Salon";

const STEEL = new THREE.MeshStandardMaterial({
  color: "#c9ccd0",
  metalness: 0.9,
  roughness: 0.28,
});
const HAIR_BITS = 46;

/** The barber of ভালোপুর. He waits for customers, stands by, and cuts. */
export class Barber {
  readonly body = new Character({
    model: "dokandar",
    name: "নাপিত",
    height: 1.7,
    position: new THREE.Vector3(0.3, 0, -4.7),
  });
  /** Falling pieces of hair. */
  readonly bits: THREE.InstancedMesh;
  private readonly fall = new Float32Array(HAIR_BITS * 4); // x, y, z, turn
  private state: "rest" | "attend" | "work" = "rest";
  private onHair = true;
  private time = 0;
  private readonly blades: THREE.Object3D[] = [];
  private readonly tools: THREE.Object3D[] = [];
  private readonly at = new THREE.Vector3();
  private readonly matrix = new THREE.Matrix4();
  private readonly turn = new THREE.Quaternion();
  private readonly size = new THREE.Vector3();

  constructor() {
    this.bits = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(0.004, 0.028),
      new THREE.MeshStandardMaterial({
        color: "#17110d",
        roughness: 0.7,
        side: THREE.DoubleSide,
      }),
      HAIR_BITS,
    );
    this.bits.frustumCulled = false;
    this.bits.visible = false;
    this.body.root.rotation.y = 0.2;
  }

  /** Call after the body has been loaded. */
  equip(): void {
    const { pose } = this.body;
    this.body.root.updateMatrixWorld(true);
    this.hold("Right", pose, this.scissors());
    this.hold("Left", pose, Barber.comb());
  }

  private hold(side: Side, pose: Character["pose"], tool: THREE.Object3D): void {
    const { fingers, palm } = pose.handAxes(side);
    // the tool points where the fingers point
    tool.quaternion.setFromRotationMatrix(
      new THREE.Matrix4().makeBasis(
        fingers.clone().cross(palm).normalize(),
        fingers.clone().normalize(),
        palm.clone().normalize(),
      ),
    );
    tool.position
      .copy(pose.worldPosition(`${side}Hand`))
      .addScaledVector(fingers, 0.1)
      .addScaledVector(palm, 0.025);
    tool.updateMatrixWorld(true);
    pose.bone(`${side}Hand`).attach(tool);
    tool.visible = false;
    this.tools.push(tool);
  }

  /** Two blades with rings, 17 cm long, that open and close. */
  private scissors(): THREE.Object3D {
    const tool = new THREE.Group();
    for (const s of [-1, 1]) {
      const half = new THREE.Group();
      const shape = new THREE.Shape();
      shape.moveTo(-0.004, 0);
      shape.lineTo(0.005, 0);
      shape.lineTo(0.001, 0.1);
      shape.lineTo(-0.004, 0.0);
      const blade = new THREE.Mesh(
        new THREE.ExtrudeGeometry(shape, { depth: 0.0016, bevelEnabled: false }),
        STEEL,
      );
      blade.scale.x = s;
      const shank = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0025, 0.0032, 0.055, 8),
        STEEL,
      );
      shank.position.set(-s * 0.008, -0.026, 0.0008);
      shank.rotation.z = -s * 0.28;
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.0125, 0.0026, 8, 20),
        STEEL,
      );
      ring.position.set(-s * 0.018, -0.063, 0.0008);
      half.add(blade, shank, ring);
      this.blades.push(half);
      tool.add(half);
    }
    return tool;
  }

  private static comb(): THREE.Object3D {
    const dark = new THREE.MeshStandardMaterial({
      color: "#1b1a1c",
      roughness: 0.4,
    });
    const tool = new THREE.Group();
    const spine = new THREE.Mesh(
      new THREE.BoxGeometry(0.009, 0.17, 0.004),
      dark,
    );
    spine.position.y = 0.06;
    const teeth = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.022, 0.0016, 0.0018),
      dark,
      40,
    );
    const m = new THREE.Matrix4();
    for (let i = 0; i < 40; i++)
      teeth.setMatrixAt(i, m.makeTranslation(0.014, -0.02 + i * 0.004, 0));
    tool.add(spine, teeth);
    return tool;
  }

  private stand(x: number, z: number, lookX: number, lookZ: number): void {
    const { root } = this.body;
    root.position.set(x, 0, z);
    root.rotation.y = Math.atan2(lookX - x, lookZ - z);
    this.body.play("idle", 0);
  }

  /** Waits for the next customer. */
  rest(): void {
    this.state = "rest";
    this.stand(0.3, -4.7, -0.5, 0);
    this.showTools(false);
  }

  /** Stands beside the chair while the customer chooses. */
  attend(): void {
    this.state = "attend";
    this.stand(0.1, -2.75, Salon.CHAIR.x, Salon.CHAIR.z);
    this.showTools(false);
  }

  /** Cuts; hair = the hair, not only the beard. */
  work(hair: boolean): void {
    this.state = "work";
    this.onHair = hair;
    this.time = 0;
    this.stand(-1.02, Salon.CHAIR.z + 0.66, Salon.CHAIR.x, Salon.CHAIR.z);
    this.showTools(true);
    for (let i = 0; i < HAIR_BITS; i++) this.fall[i * 4 + 1] = -1;
  }

  private showTools(on: boolean): void {
    for (const tool of this.tools) tool.visible = on;
    this.bits.visible = on;
  }

  /** Hands and tools, after the animation. head = the customer's. */
  finish(dt: number, head: THREE.Vector3, eye: THREE.Vector3): void {
    // from far away nobody sees him in his shop
    const near = Math.abs(eye.x) < 13 && eye.z < 15;
    this.body.root.visible = near;
    this.body.resting = !near;
    if (this.state === "rest") return;
    const { body } = this;
    const { pose, root } = body;
    root.updateMatrixWorld(true);
    pose.lookAt(head, root.rotation.y, 0.9);
    if (this.state !== "work") return;
    this.time += dt;
    const t = this.time;
    // the hands wander over the head; the scissors close three times a second
    const high = this.onHair ? 0.09 : -0.09;
    const wander = Math.sin(t * 1.15);
    const right = this.at.set(
      head.x + 0.02 + 0.09 * wander,
      head.y + high + 0.03 * Math.sin(t * 2.3),
      head.z + 0.19,
    );
    const down = new THREE.Vector3(0.75, -0.55, 0.35).normalize();
    const reach = (side: Side, tip: THREE.Vector3, fingers: THREE.Vector3) => {
      // the wrist is behind the tip of the tool
      const wrist = tip.clone().addScaledVector(fingers, -0.19);
      pose.reach(side, wrist, down, 1);
      pose.aimHand(side, { fingers, palm: new THREE.Vector3(0, -1, 0) }, 1);
      pose.curlFingers(side, 0.42);
    };
    reach("Right", right, new THREE.Vector3(-0.35, -0.1, -0.93).normalize());
    const left = right.clone();
    left.x -= 0.1;
    left.y += 0.03;
    reach("Left", left, new THREE.Vector3(0.45, -0.15, -0.88).normalize());
    const open = 0.06 + 0.2 * Math.abs(Math.sin(t * 9.4));
    this.blades.forEach((b, i) => (b.rotation.z = (i ? 1 : -1) * open));
    this.dropHair(dt, right);
  }

  private dropHair(dt: number, from: THREE.Vector3): void {
    const { fall } = this;
    let fresh = Math.random() < dt * 22 ? 1 : 0;
    for (let i = 0; i < HAIR_BITS; i++) {
      const k = i * 4;
      if (fall[k + 1] < 0) {
        if (fresh > 0) {
          fresh--;
          fall[k] = from.x + (Math.random() - 0.5) * 0.1;
          fall[k + 1] = from.y;
          fall[k + 2] = from.z - 0.02 + Math.random() * 0.05;
          fall[k + 3] = Math.random() * 6;
        }
      } else {
        fall[k + 1] -= dt * 0.85;
        fall[k + 3] += dt * 5;
      }
      this.turn.setFromAxisAngle(
        this.size.set(0.5, 0.3, 0.8).normalize(),
        fall[k + 3],
      );
      this.matrix.compose(
        new THREE.Vector3(fall[k], fall[k + 1], fall[k + 2]),
        this.turn,
        this.size.setScalar(fall[k + 1] > 0 ? 1 : 0),
      );
      this.bits.setMatrixAt(i, this.matrix);
    }
    this.bits.instanceMatrix.needsUpdate = true;
  }
}
