import * as THREE from "three";
import type { Character } from "../../entities/Character";
import { Tricycle } from "../../world/bazaar/vehicles";

/** Hips above the saddle, for somebody of 1.77 m. */
const HIPS = 0.085;

/** Shanto sits on the saddle, whatever his animation does; bend = how far he leans ahead. */
export function sitOnSaddle(driver: Character, van: Tricycle, bend: number): void {
  const { root, pose } = driver;
  const { x, y, z } = van.root.rotation;
  root.rotation.set(x, y, z, "YXZ");
  root.updateMatrixWorld(true);
  const hips = pose.worldPosition("Hips").sub(root.position);
  const { SADDLE } = Tricycle;
  // sitting he bobs a little with the pedals
  const at = new THREE.Vector3(Math.sin(van.crank) * 0.01, SADDLE.y + HIPS + Math.sin(van.crank * 2) * 0.005, SADDLE.z - 0.04);
  root.position.copy(van.root.localToWorld(at)).sub(hips);
  root.updateMatrixWorld(true);
  pose.bow(bend);
}

/** The feet of the driver are on the pedals, and his hands on the handlebar. */
export function pedalVan(driver: Character, van: Tricycle): void {
  const { root } = van;
  driver.root.updateMatrixWorld(true);
  const forward = new THREE.Vector3(0, 0.35, 1).applyQuaternion(root.quaternion);
  for (const side of ["Left", "Right"] as const) {
    const s = side === "Left" ? 1 : -1;
    const pedal = root.localToWorld(van.pedal(side, new THREE.Vector3()));
    pedal.y += 0.1;
    pedal.addScaledVector(forward, -0.1);
    driver.pose.step(side, pedal, forward, 1);
    const grip = root.localToWorld(new THREE.Vector3(Tricycle.GRIPS.x * s, Tricycle.GRIPS.y, Tricycle.GRIPS.z));
    grip.y += 0.05;
    grip.addScaledVector(forward, -0.07);
    driver.pose.reach(side, grip, new THREE.Vector3(s * 0.8, -0.6, -0.2).applyQuaternion(root.quaternion), 1);
    driver.pose.curlFingers(side, 0.6);
  }
}
