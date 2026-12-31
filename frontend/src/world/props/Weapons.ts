import * as THREE from "three";
import { freeMemory } from "../../engine/freeMemory";
import type { Character } from "../../entities/Character";
import { Halos } from "../bazaar/Halos";

/** Something in the right hand of a man of Moti Sardar. */
abstract class InHand {
  readonly root = new THREE.Group();
  /** null = it is not there. */
  holder: Character | null = null;
  /** How far his fingers are closed round it. */
  protected readonly fist: number = 0.86;

  protected add(shape: THREE.BufferGeometry, material: THREE.Material, at: [number, number, number] = [0, 0, 0]): void {
    const mesh = new THREE.Mesh(shape, material);
    mesh.position.set(...at);
    mesh.castShadow = true;
    this.root.add(mesh);
  }

  /** After his hand has moved: it lies in his fist. */
  finish(): void {
    const { holder, root } = this;
    root.visible = holder !== null;
    if (!holder) return;
    const { pose } = holder;
    pose.curlFingers("Right", this.fist, 1);
    holder.root.updateMatrixWorld(true);
    const { fingers, palm } = pose.handAxes("Right");
    const thumb = fingers.clone().cross(palm).normalize();
    const first = pose.worldPosition("RightHandIndex1", new THREE.Vector3());
    const last = pose.worldPosition("RightHandRing1", new THREE.Vector3());
    root.position.copy(first.lerp(last, 0.5)).addScaledVector(palm, 0.034).addScaledVector(fingers, 0.012);
    this.lie(fingers, palm, thumb);
    root.updateMatrixWorld(true);
    pose.bendThumb("Right", root.localToWorld(this.thumbAt.clone()), 1);
  }

  /** The tip of his thumb lies here on it. */
  protected abstract readonly thumbAt: THREE.Vector3;

  protected abstract lie(fingers: THREE.Vector3, palm: THREE.Vector3, thumb: THREE.Vector3): void;

  dispose(): void {
    freeMemory(this.root);
  }
}

/** A knife with a wooden handle. The blade points to +Y, its edge to +Z. */
export class Knife extends InHand {
  protected readonly thumbAt = new THREE.Vector3(-0.012, 0.05, -0.014);

  constructor() {
    super();
    const steel = new THREE.MeshStandardMaterial({ color: "#b9c0c6", roughness: 0.24, metalness: 0.85 });
    const wood = new THREE.MeshStandardMaterial({ color: "#3a2415", roughness: 0.7 });
    const blade = new THREE.Shape();
    blade.moveTo(-0.012, 0);
    blade.lineTo(0.017, 0);
    blade.quadraticCurveTo(0.021, 0.1, 0.004, 0.175);
    blade.lineTo(-0.012, 0.13);
    blade.closePath();
    const flat = new THREE.ExtrudeGeometry(blade, { depth: 0.0018, bevelEnabled: true, bevelSize: 0.001, bevelThickness: 0.0009, bevelSegments: 1 });
    this.add(flat.rotateY(-Math.PI / 2), steel, [0.001, 0.055, 0]);
    this.add(new THREE.CylinderGeometry(0.0125, 0.0145, 0.118, 12).scale(0.8, 1, 1.15), wood);
    this.add(new THREE.BoxGeometry(0.02, 0.006, 0.04), steel, [0, 0.057, 0]);
    this.root.visible = false;
  }

  /** It lies aslant in his palm: the blade goes on where his arm ends, with its edge to the inner side. */
  protected lie(fingers: THREE.Vector3, palm: THREE.Vector3, thumb: THREE.Vector3): void {
    const y = fingers.clone().multiplyScalar(0.8).addScaledVector(thumb, 0.6);
    this.root.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(y.clone().cross(palm), y, palm));
  }
}

/** Seconds that one sees the fire of a shot. */
const FLASH = 0.075;

/** A small pistol. The barrel points to +Z. */
export class Pistol extends InHand {
  protected override readonly fist = 0.72;
  protected readonly thumbAt = new THREE.Vector3(0.017, 0.036, 0.034);
  private readonly fire: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;
  private readonly halos = new Halos();
  private left = 0;

  constructor() {
    super();
    const steel = new THREE.MeshStandardMaterial({ color: "#24272b", roughness: 0.36, metalness: 0.7 });
    const grip = new THREE.MeshStandardMaterial({ color: "#1a1410", roughness: 0.8 });
    this.add(new THREE.BoxGeometry(0.024, 0.03, 0.165), steel, [0, 0.056, 0.052]);
    this.add(new THREE.BoxGeometry(0.021, 0.014, 0.14), steel, [0, 0.035, 0.045]);
    this.add(new THREE.BoxGeometry(0.023, 0.1, 0.036).rotateX(0.2), grip, [0, -0.012, -0.004]);
    this.add(new THREE.TorusGeometry(0.017, 0.0028, 6, 16).rotateY(Math.PI / 2), steel, [0, 0.016, 0.036]);
    this.add(new THREE.CylinderGeometry(0.0058, 0.0058, 0.004, 12).rotateX(Math.PI / 2), grip, [0, 0.058, 0.135]);
    this.add(new THREE.BoxGeometry(0.004, 0.007, 0.006), steel, [0, 0.074, 0.126]);
    const point = new THREE.BufferGeometry();
    point.setAttribute("position", new THREE.Float32BufferAttribute([0, 0.058, 0.2], 3));
    const shine = this.halos.material(1.5, 1);
    shine.color.set("#ffce7a");
    this.fire = new THREE.Points(point, shine);
    this.fire.frustumCulled = false;
    this.fire.visible = false;
    this.root.add(this.fire);
    this.root.visible = false;
  }

  /** It shoots. */
  shoot(): void {
    this.left = FLASH;
  }

  /** One sees the fire just now. */
  get flashes(): boolean {
    return this.left > 0;
  }

  update(dt: number): void {
    this.fire.visible = this.left > 0;
    this.left = Math.max(0, this.left - dt);
  }

  protected lie(fingers: THREE.Vector3, palm: THREE.Vector3, thumb: THREE.Vector3): void {
    // the handle stands deep in his hand
    this.root.position.addScaledVector(fingers, -0.03).addScaledVector(palm, -0.014);
    this.root.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(palm, thumb, fingers));
  }

  override finish(): void {
    super.finish();
    // the first finger lies on the trigger, not round the handle
    this.holder?.pose.openFinger("Right", "Index", 0.42);
  }

  override dispose(): void {
    super.dispose();
    this.halos.dispose();
  }
}
