import { Trash2 } from "lucide-react";
import { COLORS, mono } from "../theme.js";
import { MEAL_LABELS } from "../utils.js";

export default function EntryRow({ entry, onCycleMeal, onDelete }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        background: COLORS.surface,
        border: `1px solid ${COLORS.line}`,
        borderRadius: 8,
        padding: "10px 12px",
      }}
    >
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: 14, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{entry.name}</div>
        <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 4, flexWrap: "wrap" }}>
          <span style={{ ...mono, fontSize: 11, color: COLORS.chalkDim }}>{entry.time}</span>
          <button
            onClick={onCycleMeal}
            title="Tap to change meal"
            style={{
              ...mono,
              fontSize: 9,
              letterSpacing: "0.06em",
              color: COLORS.chalkDim,
              background: COLORS.surfaceRaised,
              border: `1px solid ${COLORS.line}`,
              borderRadius: 4,
              padding: "2px 6px",
              cursor: "pointer",
            }}
          >
            {MEAL_LABELS[entry.mealType || "snack"]}
          </button>
          {entry.eatingOut && (
            <span
              style={{
                ...mono,
                fontSize: 9,
                letterSpacing: "0.06em",
                color: COLORS.protein,
                background: "rgba(196,98,45,0.15)",
                border: `1px solid ${COLORS.proteinSoft}`,
                borderRadius: 4,
                padding: "2px 6px",
              }}
            >
              {entry.restaurant ? entry.restaurant.toUpperCase() : "EATING OUT"}
            </span>
          )}
        </div>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 12, flexShrink: 0 }}>
        <div style={{ ...mono, fontSize: 12, textAlign: "right" }}>
          <div style={{ color: COLORS.cal }}>{entry.calories} cal</div>
          <div style={{ color: COLORS.protein }}>{entry.protein}g pro</div>
        </div>
        <button onClick={onDelete} style={{ background: "none", border: "none", color: COLORS.chalkDim, cursor: "pointer", padding: 4 }}>
          <Trash2 size={15} />
        </button>
      </div>
    </div>
  );
}
