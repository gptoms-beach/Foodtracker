import { X } from "lucide-react";
import { COLORS, mono } from "../theme.js";

export default function Toast({ message, onUndo, onDismiss }) {
  return (
    <div
      style={{
        position: "fixed",
        bottom: "calc(104px + env(safe-area-inset-bottom))",
        left: 16,
        right: 16,
        background: COLORS.surfaceRaised,
        border: `1px solid ${COLORS.line}`,
        borderRadius: 8,
        padding: "10px 12px 10px 14px",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 12,
        zIndex: 60,
        boxShadow: "0 4px 16px rgba(0,0,0,0.4)",
      }}
    >
      <span style={{ fontSize: 13, color: COLORS.chalk, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
        {message}
      </span>
      <div style={{ display: "flex", alignItems: "center", gap: 12, flexShrink: 0 }}>
        {onUndo && (
          <button
            onClick={() => {
              onUndo();
              onDismiss();
            }}
            style={{ ...mono, fontSize: 12, letterSpacing: "0.06em", color: COLORS.cal, background: "none", border: "none", cursor: "pointer", fontWeight: 700 }}
          >
            UNDO
          </button>
        )}
        <button onClick={onDismiss} style={{ background: "none", border: "none", color: COLORS.chalkDim, cursor: "pointer", padding: 2 }}>
          <X size={14} />
        </button>
      </div>
    </div>
  );
}
