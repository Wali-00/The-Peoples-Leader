interface Props {
  name: string;
  value: number;
  max: number;
}

/** Shanto's life bar in the top-left corner. Turns red when life is low. */
export function HealthBar({ name, value, max }: Props) {
  const ratio = Math.max(0, value / max);
  const level = ratio > 0.5 ? "high" : ratio > 0.25 ? "mid" : "low";
  return (
    <div className="health">
      <div className="health-name">{name}</div>
      <div className="health-track">
        <div
          className={`health-fill ${level}`}
          style={{ width: `${ratio * 100}%` }}
        />
      </div>
      <div className="health-number">
        {Math.ceil(value)} / {max}
      </div>
    </div>
  );
}
