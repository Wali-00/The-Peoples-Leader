/**
 * The print of a thumb in blue ink. The same number always gives the same print; other
 * numbers differ in their tilt, their shape and the place of the whorl.
 */
export function thumbPrint(c: CanvasRenderingContext2D, x: number, y: number, high: number, kind: number): void {
  const pick = (i: number) => ((kind * 97 + i * 41) % 17) / 16 - 0.5;
  const tilt = pick(1) * 1.3;
  const slim = 0.66 + pick(2) * 0.2;
  const [cx, cy] = [pick(3) * high * 0.3, pick(4) * high * 0.42];
  const half = high / 2;
  c.save();
  c.translate(x, y);
  c.rotate(tilt);
  c.beginPath();
  c.ellipse(0, 0, half * slim, half, 0, 0, 7);
  c.fillStyle = "rgba(52,52,128,0.16)";
  c.fill();
  c.clip();
  c.strokeStyle = "rgba(38,38,112,0.85)";
  c.lineWidth = high * 0.036;
  const gap = high * 0.075;
  for (let r = gap * 0.6; r < high * 1.2; r += gap) {
    c.beginPath();
    c.ellipse(cx, cy, r * (0.62 + slim * 0.3), r, pick(5) * 0.8, 0, 7);
    c.stroke();
  }
  // here the ink did not take
  c.strokeStyle = "rgba(241,232,210,0.9)";
  c.lineWidth = high * 0.05;
  c.beginPath();
  c.moveTo(-half, pick(6) * high);
  c.lineTo(half, pick(7) * high);
  c.stroke();
  c.restore();
}
