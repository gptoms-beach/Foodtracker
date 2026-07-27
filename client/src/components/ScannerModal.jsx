import { useEffect, useRef, useState } from "react";
import { BrowserMultiFormatReader } from "@zxing/browser";
import { BarcodeFormat, DecodeHintType } from "@zxing/library";
import { Camera, X, Loader2 } from "lucide-react";
import { COLORS, mono } from "../theme.js";
import { lookupBarcode } from "../api.js";

const HINTS = new Map();
HINTS.set(DecodeHintType.POSSIBLE_FORMATS, [
  BarcodeFormat.EAN_13,
  BarcodeFormat.EAN_8,
  BarcodeFormat.UPC_A,
  BarcodeFormat.UPC_E,
  BarcodeFormat.CODE_128,
]);

export default function ScannerModal({ onClose, onResult, onPhotoFallback }) {
  const videoRef = useRef(null);
  const [status, setStatus] = useState("scanning"); // scanning | looking-up | error | denied
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    const reader = new BrowserMultiFormatReader(HINTS);
    let cancelled = false;
    let controls = null;

    reader
      .decodeFromConstraints({ video: { facingMode: "environment" } }, videoRef.current, async (result) => {
        if (cancelled || !result) return;
        cancelled = true;
        controls?.stop();
        setStatus("looking-up");
        try {
          const product = await lookupBarcode(result.getText());
          onResult(product);
        } catch (e) {
          setStatus("error");
          setErrorMsg(e.message || "Couldn't find that product");
        }
      })
      .then((c) => {
        controls = c;
      })
      .catch(() => {
        if (cancelled) return;
        setStatus("denied");
        setErrorMsg("Couldn't access the camera — check permissions, or photograph the label instead.");
      });

    return () => {
      cancelled = true;
      controls?.stop();
    };
  }, [onResult]);

  return (
    <div style={{ position: "fixed", inset: 0, background: "#000", zIndex: 70, display: "flex", flexDirection: "column" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: 16 }}>
        <div style={{ ...mono, fontSize: 12, letterSpacing: "0.1em", color: COLORS.chalk }}>SCAN BARCODE</div>
        <button onClick={onClose} style={{ background: "none", border: "none", color: COLORS.chalk, cursor: "pointer" }}>
          <X size={22} />
        </button>
      </div>

      <div style={{ flex: 1, position: "relative", overflow: "hidden" }}>
        <video ref={videoRef} style={{ width: "100%", height: "100%", objectFit: "cover" }} muted playsInline />
        {status === "scanning" && (
          <div style={{ position: "absolute", inset: "30% 15%", border: `2px solid ${COLORS.cal}`, borderRadius: 12, pointerEvents: "none" }} />
        )}
        {status === "looking-up" && (
          <div
            style={{
              position: "absolute",
              inset: 0,
              background: "rgba(0,0,0,0.6)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexDirection: "column",
              gap: 8,
            }}
          >
            <Loader2 size={28} color={COLORS.chalk} className="animate-spin" />
            <div style={{ ...mono, fontSize: 12, color: COLORS.chalk }}>LOOKING UP PRODUCT...</div>
          </div>
        )}
      </div>

      <div style={{ padding: 16, display: "flex", flexDirection: "column", gap: 10 }}>
        {(status === "error" || status === "denied") && (
          <div style={{ color: COLORS.danger, fontSize: 13, textAlign: "center" }}>{errorMsg}</div>
        )}
        <button
          onClick={onPhotoFallback}
          style={{
            background: COLORS.surfaceRaised,
            border: `1px solid ${COLORS.line}`,
            borderRadius: 8,
            padding: "12px 14px",
            color: COLORS.chalk,
            ...mono,
            fontSize: 12,
            letterSpacing: "0.06em",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            cursor: "pointer",
          }}
        >
          <Camera size={14} color={COLORS.cal} />
          NO BARCODE? PHOTOGRAPH THE LABEL INSTEAD
        </button>
      </div>
    </div>
  );
}
