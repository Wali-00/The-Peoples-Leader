import * as THREE from "three";
import { bangla } from "../../game/styles";
import { PLATFORM } from "../bazaar/vehicles";
import { picture } from "./HeldSheet";
import { HAND } from "./paper";

const [WIDE, HIGH] = [0.62, 0.27];

/** The number of a van, painted on a tin sheet that hangs at its rear end. */
export function vanPlate(number: number): THREE.Mesh {
  const map = picture(744, 324, "#1d5a3c", (c) => {
    c.strokeStyle = "#f0d98a";
    c.lineWidth = 12;
    c.strokeRect(14, 14, 716, 296);
    c.textAlign = "center";
    c.fillStyle = "#f6efd8";
    c.font = `600 62px ${HAND}`;
    c.fillText("ভ্যান নম্বর", 372, 92);
    c.fillStyle = "#ffd766";
    c.font = `700 188px ${HAND}`;
    c.fillText([...String(number)].map((n) => bangla(Number(n))).join(" "), 372, 270);
  });
  map.anisotropy = 8;
  const tin = new THREE.MeshStandardMaterial({ color: "#5f6a66", roughness: 0.5, metalness: 0.5 });
  const front = new THREE.MeshStandardMaterial({ map, roughness: 0.6 });
  // it looks to the back: that is -Z of the van
  const plate = new THREE.Mesh(new THREE.BoxGeometry(WIDE, HIGH, 0.008), [tin, tin, tin, tin, tin, front]);
  plate.position.set(0, PLATFORM.high + 0.02, PLATFORM.middle - PLATFORM.long / 2 - 0.03);
  plate.castShadow = true;
  return plate;
}
