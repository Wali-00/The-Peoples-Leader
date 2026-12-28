import { bangla } from "../../game/styles";

/** So many pictures prove everything. */
const ALL = 3;

/** What one sees through Mitu's camera when it takes single pictures. */
export function PhotoFinder({ taken, watched }: { taken: number; watched: boolean }) {
  return (
    <div className={watched ? "photo-finder watched" : "photo-finder"}>
      <span className="photo-count">
        ছবি {bangla(taken)}/{bangla(ALL)}
      </span>
      <span className="photo-cross" />
      {/* a new picture: the shutter closes for a moment */}
      {taken > 0 && <span key={taken} className="photo-flash" />}
    </div>
  );
}
