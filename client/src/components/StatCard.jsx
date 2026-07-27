import { COLORS, mono, display } from "../theme.js";
import PlateBar from "./PlateBar.jsx";

export default function StatCard({ label, consumed, goal, color, overColor, unit, avg }) {
  const pct = goal > 0 ? (consumed / goal) * 100 : 0;
  const remaining = goal - consumed;
  return (
    <div
      style={{
        background: COLORS.surface,
        borderRadius: 10,
        padding: "16px 16px 14px",
        flex: 1,
        border: `1px solid ${COLORS.line}`,
      }}
    >
      <div style={{ ...mono, fontSize: 11, color: COLORS.chalkDim, letterSpacing: "0.12em", marginBottom: 6 }}>
        {label}
      </div>
      <div style={{ display: "flex", alignItems: "baseline", gap: 6, marginBottom: 10 }}>
        <span style={{ ...display, fontSize: 30, color: COLORS.chalk }}>{Math.round(consumed)}</span>
        <span style={{ ...mono, fontSize: 13, color: COLORS.chalkDim }}>
          / {goal}
          {unit}
        </span>
      </div>
      <PlateBar pct={pct} color={color} overColor={overColor} />
      <div style={{ ...mono, fontSize: 11, color: remaining >= 0 ? COLORS.chalkDim : COLORS.danger, marginTop: 6 }}>
        {remaining >= 0 ? `${Math.round(remaining)}${unit} left` : `${Math.round(-remaining)}${unit} over`}
      </div>
      {avg != null && (
        <div style={{ ...mono, fontSize: 10, color: COLORS.chalkDim, marginTop: 4, opacity: 0.8 }}>
          {Math.round(avg.value)}
          {unit} avg · {avg.days}d
        </div>
      )}
    </div>
  );
}
