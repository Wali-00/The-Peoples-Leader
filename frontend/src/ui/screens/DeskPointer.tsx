import { type MouseEvent, useState } from "react";
import type { PaperScene } from "../../game/missions/PaperScene";

/** Where the mouse is in the picture: -1..1 across and up. */
const inPicture = (e: MouseEvent): [number, number] => [
  (e.clientX / window.innerWidth) * 2 - 1,
  1 - (e.clientY / window.innerHeight) * 2,
];

/** Papers lie before Shanto: the mouse is free, and a click takes one of them. */
export function DeskPointer({ desk }: { desk: PaperScene }) {
  const [over, setOver] = useState(false);
  return (
    <div
      className={over ? "desk-pointer over" : "desk-pointer"}
      onMouseMove={(e) => setOver(desk.point(...inPicture(e)))}
      onClick={(e) => {
        desk.pick(...inPicture(e));
        setOver(false);
      }}
    />
  );
}
