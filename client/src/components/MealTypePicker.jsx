import { COLORS, mono } from "../theme.js";
import { MEAL_TYPES, MEAL_LABELS } from "../utils.js";

export default function MealTypePicker({ value, onChange }) {
  return (
    <div>
      <div style={{ ...mono, fontSize: 10, color: COLORS.chalkDim, letterSpacing: "0.08em", marginBottom: 4 }}>MEAL</div>
      <div style={{ display: "flex", gap: 6 }}>
        {MEAL_TYPES.map((mt) => {
          const active = value === mt;
          return (
            <button
              key={mt}
              onClick={() => onChange(mt)}
              style={{
                flex: 1,
                background: active ? COLORS.cal : COLORS.surface,
                border: `1px solid ${active ? COLORS.cal : COLORS.line}`,
                borderRadius: 6,
                padding: "8px 4px",
                color: COLORS.chalk,
                ...mono,
                fontSize: 10,
                letterSpacing: "0.04em",
                cursor: "pointer",
              }}
            >
              {MEAL_LABELS[mt]}
            </button>
          );
        })}
      </div>
    </div>
  );
}
