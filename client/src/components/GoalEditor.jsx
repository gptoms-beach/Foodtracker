import { useState } from "react";
import { COLORS, mono } from "../theme.js";
import Field from "./Field.jsx";

export default function GoalEditor({ goals, onSave }) {
  const [cal, setCal] = useState(String(goals.calories));
  const [pro, setPro] = useState(String(goals.protein));
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <Field label="DAILY CALORIE GOAL" value={cal} onChange={setCal} type="number" />
      <Field label="DAILY PROTEIN GOAL (g)" value={pro} onChange={setPro} type="number" />
      <button
        onClick={() => {
          const c = parseFloat(cal);
          const p = parseFloat(pro);
          if (!isNaN(c) && !isNaN(p)) onSave({ calories: Math.round(c), protein: Math.round(p) });
        }}
        style={{
          background: COLORS.protein,
          border: "none",
          borderRadius: 8,
          padding: "10px",
          color: COLORS.chalk,
          ...mono,
          fontSize: 12,
          cursor: "pointer",
          marginTop: 4,
        }}
      >
        SAVE GOALS
      </button>
    </div>
  );
}
