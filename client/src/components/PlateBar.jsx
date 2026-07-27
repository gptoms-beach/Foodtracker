import { COLORS } from "../theme.js";

export default function PlateBar({ pct, color, overColor }) {
  const segments = 10;
  const filled = Math.round(Math.min(pct, 100) / 10);
  const over = pct > 100;
  return (
    <div style={{ display: "flex", gap: 3 }}>
      {Array.from({ length: segments }).map((_, i) => (
        <div
          key={i}
          style={{
            flex: 1,
            height: 16,
            borderRadius: 2,
            background: i < filled ? (over ? overColor : color) : COLORS.line,
            transition: "background 0.3s",
          }}
        />
      ))}
    </div>
  );
}
