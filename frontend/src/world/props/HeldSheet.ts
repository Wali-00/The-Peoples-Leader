import * as THREE from "three";
import { freeMemory } from "../../engine/freeMemory";
import { type Edge, type Handed, turnOf } from "../../game/missions/holding";

const PAPER = "#efe4c8";

/** Something flat that goes from hand to hand. */
export abstract class HeldThing implements Handed {
  /** Its origin is the lower side of one end; +X points into the thing, +Y is its front. */
  readonly root = new THREE.Group();
  /** Metres from one end to the other. */
  private readonly long: number;

  protected constructor(long: number) {
    this.long = long;
    this.root.userData.moves = true;
  }

  abstract get thick(): number;

  hide(): void {
    this.root.visible = false;
  }

  /** The end of it that is in a hand; far = the other end, for somebody who takes it. */
  end(far: boolean): Edge {
    const { position, quaternion } = this.root;
    const into = new THREE.Vector3(1, 0, 0).applyQuaternion(quaternion);
    const front = new THREE.Vector3(0, 1, 0).applyQuaternion(quaternion);
    const at = position.clone();
    if (far) {
      at.addScaledVector(into, this.long);
      into.negate();
    }
    return { at, into, front };
  }

  /** It lies in a hand that holds it at this edge. far = at its other end. */
  lie(edge: Edge, far: boolean): void {
    const { position, quaternion } = this.root;
    position.copy(edge.at);
    const into = edge.into.clone();
    if (far) {
      position.addScaledVector(into, this.long);
      into.negate();
    }
    quaternion.copy(turnOf({ at: position, into, front: edge.front }));
  }

  dispose(): void {
    freeMemory(this.root);
  }
}

/** A folded sheet, and the page somebody reads when it is open. */
export abstract class HeldSheet extends HeldThing {
  /** When somebody reads it. +Z is the written side. */
  readonly page: THREE.Mesh;

  protected constructor(long: number, page: THREE.Mesh) {
    super(long);
    this.page = page;
    page.userData.moves = true;
  }

  /** Folded, as one hands it to somebody. */
  fold(): void {
    this.root.visible = true;
    this.page.visible = false;
  }

  /** Only the open page. */
  unfold(): void {
    this.root.visible = false;
    this.page.visible = true;
  }

  override hide(): void {
    super.hide();
    this.page.visible = false;
  }

  override dispose(): void {
    super.dispose();
    freeMemory(this.page);
  }
}

/** A thin thing that lies flat, with a picture on both sides. */
export function flat(
  [long, wide]: [number, number],
  thick: number,
  map: THREE.Texture,
): THREE.Mesh {
  const material = new THREE.MeshStandardMaterial({ map, roughness: 0.85 });
  const edge = new THREE.MeshStandardMaterial({ color: PAPER, roughness: 0.9 });
  const side = [edge, edge, material, material, edge, edge];
  return new THREE.Mesh(new THREE.BoxGeometry(long, thick, wide), side);
}

/** Something drawn, for one side of a thing. */
export function picture(
  wide: number,
  high: number,
  color: string,
  paint: (c: CanvasRenderingContext2D) => void,
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = wide;
  canvas.height = high;
  const c = canvas.getContext("2d")!;
  c.fillStyle = color;
  c.fillRect(0, 0, wide, high);
  paint(c);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

/** An open page with a crease across its middle, so it is not quite flat. */
export function foldedPage(
  { wide, high }: { wide: number; high: number },
  map: THREE.Texture,
): THREE.Mesh {
  const page = new THREE.Mesh(
    new THREE.PlaneGeometry(wide, high, 1, 8),
    new THREE.MeshStandardMaterial({ map, roughness: 0.9 }),
  );
  const at = page.geometry.attributes.position;
  for (let i = 0; i < at.count; i++) at.setZ(i, Math.abs(at.getY(i)) * 0.04);
  page.geometry.computeVertexNormals();
  page.castShadow = true;
  // nothing is written on its back
  page.add(
    new THREE.Mesh(
      page.geometry,
      new THREE.MeshStandardMaterial({ color: PAPER, roughness: 0.9, side: THREE.BackSide }),
    ),
  );
  return page;
}
