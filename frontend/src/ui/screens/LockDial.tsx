import { useState } from "react";
import { bangla } from "../../game/styles";

/** A lock with three wheels: the player turns them, and pulls. onTry(-1) = he goes away once more. */
export function LockDial({ wrong, onTry }: { wrong: boolean; onTry: (code: number) => void }) {
  const [wheels, setWheels] = useState([0, 0, 0]);
  const turn = (i: number, by: number) =>
    setWheels((now) => now.map((n, k) => (k === i ? (n + by + 10) % 10 : n)));
  return (
    <div className="lock-dial">
      <h2>তালার তিনটা সংখ্যা মেলাও</h2>
      <div>
        {wheels.map((n, i) => (
          <span key={i}>
            <button onClick={() => turn(i, 1)} aria-label="বাড়াও">▲</button>
            <b>{bangla(n)}</b>
            <button onClick={() => turn(i, -1)} aria-label="কমাও">▼</button>
          </span>
        ))}
      </div>
      <p>{wrong ? "খুলল না। কাগজের টুকরোটা আবার মনে করো" : "চিরকুট: \"তালার নম্বর আমার ভ্যানের নম্বর\""}</p>
      <button className="lock-pull" onClick={() => onTry(wheels[0] * 100 + wheels[1] * 10 + wheels[2])}>
        তালা টানো
      </button>
      <button className="lock-away" onClick={() => onTry(-1)}>
        আগে আশেপাশে খুঁজে দেখি
      </button>
    </div>
  );
}
