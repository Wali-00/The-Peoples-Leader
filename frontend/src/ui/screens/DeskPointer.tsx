import { type MouseEvent, useState } from "react";
import type { VillageLife } from "../../game/VillageLife";

/** Where the mouse is in the picture: -1..1 across and up. */
const inPicture = (e: MouseEvent): [number, number] => [
  (e.clientX / window.innerWidth) * 2 - 1,
  1 - (e.clientY / window.innerHeight) * 2,
];

/** Something lies before Shanto: the mouse is free, and a click takes it. aims = the mouse turns a camera instead. */
export function DeskPointer({ life, aims }: { life: VillageLife; aims: boolean }) {
  const [over, setOver] = useState(false);
  return (
    <div
      className={`desk-pointer${over ? " over" : ""}${aims ? " aims" : ""}`}
      onMouseMove={(e) => setOver(life.point(...inPicture(e)))}
      onClick={(e) => {
        life.pick(...inPicture(e));
        setOver(false);
      }}
    />
  );
}
