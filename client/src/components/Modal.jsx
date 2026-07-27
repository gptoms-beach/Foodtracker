import { X } from "lucide-react";
import { COLORS, mono } from "../theme.js";

export default function Modal({ children, onClose, title }) {
  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.6)",
        display: "flex",
        alignItems: "flex-end",
        justifyContent: "center",
        zIndex: 50,
      }}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: COLORS.surfaceRaised,
          borderTopLeftRadius: 16,
          borderTopRightRadius: 16,
          padding: 20,
          width: "100%",
          maxWidth: 480,
          borderTop: `1px solid ${COLORS.line}`,
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <div style={{ ...mono, fontSize: 12, letterSpacing: "0.1em", color: COLORS.chalkDim }}>{title}</div>
          <button onClick={onClose} style={{ background: "none", border: "none", color: COLORS.chalkDim, cursor: "pointer" }}>
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
