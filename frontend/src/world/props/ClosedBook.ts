import * as THREE from "three";

/** Mitu's account book, closed. */
export function closedBook(): THREE.Mesh {
  const canvas = document.createElement("canvas");
  canvas.width = 420;
  canvas.height = 600;
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#1f4a3a";
  c.fillRect(0, 0, 420, 600);
  c.fillStyle = "#efe6cc";
  c.fillRect(70, 130, 280, 170);
  c.fillStyle = "#6b2320";
  c.textAlign = "center";
  c.font = '700 58px "Hind Siliguri", sans-serif';
  c.fillText("হিসাবের", 210, 205);
  c.fillText("খাতা", 210, 270);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const cover = new THREE.MeshStandardMaterial({ map, roughness: 0.7 });
  const side = new THREE.MeshStandardMaterial({ color: "#e6dcc0", roughness: 0.95 });
  const book = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.3, 0.022), [side, side, side, side, cover, cover]);
  book.castShadow = true;
  book.visible = false;
  book.userData.moves = true;
  return book;
}
