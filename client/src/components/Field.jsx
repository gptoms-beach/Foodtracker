import { COLORS, mono } from "../theme.js";

export default function Field({ label, value, onChange, type = "text" }) {
  return (
    <div>
      <div style={{ ...mono, fontSize: 10, color: COLORS.chalkDim, letterSpacing: "0.08em", marginBottom: 4 }}>
        {label}
      </div>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        style={{
          width: "100%",
          background: COLORS.surface,
          border: `1px solid ${COLORS.line}`,
          borderRadius: 8,
          padding: "10px 12px",
          color: COLORS.chalk,
          fontSize: 14,
          outline: "none",
          boxSizing: "border-box",
        }}
      />
    </div>
  );
}
