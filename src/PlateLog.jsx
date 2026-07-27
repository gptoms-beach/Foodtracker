import React, { useState, useEffect, useCallback } from "react";
import { ChevronLeft, ChevronRight, Plus, Settings, Trash2, Sparkles, X, Loader2, Camera } from "lucide-react";

// ---------- Theme ----------
const COLORS = {
  bg: "#1C1C1E",
  surface: "#242426",
  surfaceRaised: "#2C2C2E",
  line: "#3A3A3C",
  chalk: "#F5F3EE",
  chalkDim: "#A8A6A0",
  cal: "#3E6C8E",       // iron blue
  calSoft: "#2C4A5E",
  protein: "#C4622D",   // rust plate
  proteinSoft: "#8C4520",
  danger: "#B5453A",
  good: "#6B9080",
};

const mono = { fontFamily: "'SF Mono', 'Roboto Mono', 'IBM Plex Mono', ui-monospace, monospace" };
const display = { fontFamily: "'Arial Black', 'Helvetica Neue', sans-serif", letterSpacing: "0.02em" };

function todayKey(d = new Date()) {
  const y = d.getFullYear(), m = String(d.getMonth() + 1).padStart(2, "0"), day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
function fmtHeader(d) {
  const today = todayKey();
  const key = todayKey(d);
  if (key === today) return "TODAY";
  const yest = new Date(); yest.setDate(yest.getDate() - 1);
  if (key === todayKey(yest)) return "YESTERDAY";
  return d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" }).toUpperCase();
}
function uid() { return Math.random().toString(36).slice(2, 10); }

async function callClaude(promptText) {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "claude-sonnet-4-6",
      max_tokens: 1000,
      messages: [{ role: "user", content: promptText }],
    }),
  });
  if (!res.ok) throw new Error("API request failed");
  const data = await res.json();
  const text = (data.content || []).filter(b => b.type === "text").map(b => b.text).join("\n");
  const cleaned = text.replace(/```json|```/g, "").trim();
  return JSON.parse(cleaned);
}

async function callClaudeVision(base64, mediaType, promptText) {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "claude-sonnet-4-6",
      max_tokens: 1000,
      messages: [{
        role: "user",
        content: [
          { type: "image", source: { type: "base64", media_type: mediaType, data: base64 } },
          { type: "text", text: promptText },
        ],
      }],
    }),
  });
  if (!res.ok) throw new Error("API request failed");
  const data = await res.json();
  const text = (data.content || []).filter(b => b.type === "text").map(b => b.text).join("\n");
  const cleaned = text.replace(/```json|```/g, "").trim();
  return JSON.parse(cleaned);
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result.split(",")[1]);
    r.onerror = () => reject(new Error("Read failed"));
    r.readAsDataURL(file);
  });
}

function PlateBar({ pct, color, overColor }) {
  const segments = 10;
  const filled = Math.round(Math.min(pct, 100) / 10);
  const over = pct > 100;
  return (
    <div style={{ display: "flex", gap: 3 }}>
      {Array.from({ length: segments }).map((_, i) => (
        <div key={i} style={{
          flex: 1, height: 16, borderRadius: 2,
          background: i < filled ? (over ? overColor : color) : COLORS.line,
          transition: "background 0.3s",
        }} />
      ))}
    </div>
  );
}

function StatCard({ label, consumed, goal, color, overColor, unit }) {
  const pct = goal > 0 ? (consumed / goal) * 100 : 0;
  const remaining = goal - consumed;
  return (
    <div style={{ background: COLORS.surface, borderRadius: 10, padding: "16px 16px 14px", flex: 1, border: `1px solid ${COLORS.line}` }}>
      <div style={{ ...mono, fontSize: 11, color: COLORS.chalkDim, letterSpacing: "0.12em", marginBottom: 6 }}>{label}</div>
      <div style={{ display: "flex", alignItems: "baseline", gap: 6, marginBottom: 10 }}>
        <span style={{ ...display, fontSize: 30, color: COLORS.chalk }}>{Math.round(consumed)}</span>
        <span style={{ ...mono, fontSize: 13, color: COLORS.chalkDim }}>/ {goal}{unit}</span>
      </div>
      <PlateBar pct={pct} color={color} overColor={overColor} />
      <div style={{ ...mono, fontSize: 11, color: remaining >= 0 ? COLORS.chalkDim : COLORS.danger, marginTop: 6 }}>
        {remaining >= 0 ? `${Math.round(remaining)}${unit} left` : `${Math.round(-remaining)}${unit} over`}
      </div>
    </div>
  );
}

export default function PlateLog() {
  const [date, setDate] = useState(new Date());
  const [goals, setGoals] = useState({ calories: 2200, protein: 180 });
  const [entries, setEntries] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showManual, setShowManual] = useState(false);
  const [quickText, setQuickText] = useState("");
  const [parsing, setParsing] = useState(false);
  const [parseError, setParseError] = useState("");
  const [suggestions, setSuggestions] = useState(null);
  const [suggesting, setSuggesting] = useState(false);
  const [suggestError, setSuggestError] = useState("");
  const [manualForm, setManualForm] = useState({ name: "", calories: "", protein: "", saveFav: false });
  const [favorites, setFavorites] = useState([]);
  const [favLoaded, setFavLoaded] = useState(false);
  const [showAddFavorite, setShowAddFavorite] = useState(false);
  const [favForm, setFavForm] = useState({ name: "", calories: "", protein: "" });
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState("");
  const fileInputRef = React.useRef(null);

  const dayKey = todayKey(date);

  // load settings once
  useEffect(() => {
    (async () => {
      try {
        const r = await window.storage.get("settings", false);
        if (r && r.value) setGoals(JSON.parse(r.value));
      } catch (e) { /* no settings yet */ }
      try {
        const r = await window.storage.get("favorites", false);
        if (r && r.value) setFavorites(JSON.parse(r.value));
      } catch (e) { /* no favorites yet */ }
      setLoaded(true);
      setFavLoaded(true);
    })();
  }, []);

  // load day entries whenever date changes
  useEffect(() => {
    (async () => {
      try {
        const r = await window.storage.get(`log:${dayKey}`, false);
        setEntries(r && r.value ? JSON.parse(r.value) : []);
      } catch (e) {
        setEntries([]);
      }
    })();
  }, [dayKey]);

  const persistEntries = useCallback(async (next) => {
    setEntries(next);
    try { await window.storage.set(`log:${dayKey}`, JSON.stringify(next), false); }
    catch (e) { console.error("save failed", e); }
  }, [dayKey]);

  const persistGoals = async (next) => {
    setGoals(next);
    try { await window.storage.set("settings", JSON.stringify(next), false); }
    catch (e) { console.error("save failed", e); }
  };

  const persistFavorites = async (next) => {
    setFavorites(next);
    try { await window.storage.set("favorites", JSON.stringify(next), false); }
    catch (e) { console.error("save failed", e); }
  };

  const addFavorite = (fav) => persistFavorites([...favorites, { id: uid(), ...fav }]);
  const removeFavorite = (id) => persistFavorites(favorites.filter(f => f.id !== id));
  const logFavorite = (fav) => addEntry({ name: fav.name, calories: fav.calories, protein: fav.protein });

  const consumedCal = entries.reduce((s, e) => s + e.calories, 0);
  const consumedProtein = entries.reduce((s, e) => s + e.protein, 0);

  const addEntry = (entry) => {
    const next = [...entries, { id: uid(), time: new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }), ...entry }];
    persistEntries(next);
  };
  const deleteEntry = (id) => persistEntries(entries.filter(e => e.id !== id));

  const shiftDay = (delta) => {
    const d = new Date(date); d.setDate(d.getDate() + delta); setDate(d);
  };

  const handleQuickAdd = async () => {
    if (!quickText.trim()) return;
    setParsing(true); setParseError("");
    try {
      const result = await callClaude(
        `Estimate nutrition for this meal description: "${quickText}". ` +
        `Respond with ONLY raw JSON, no markdown, no preamble, in this exact shape: ` +
        `{"name": "short meal name", "calories": number, "protein": number}. ` +
        `Use reasonable typical portion sizes if unspecified. Numbers only, no units.`
      );
      if (typeof result.calories !== "number" || typeof result.protein !== "number") throw new Error("bad shape");
      addEntry({ name: result.name || quickText, calories: Math.round(result.calories), protein: Math.round(result.protein) });
      setQuickText("");
    } catch (e) {
      setParseError("Couldn't estimate that meal — try rephrasing or use manual entry.");
    } finally {
      setParsing(false);
    }
  };

  const handleManualAdd = () => {
    const cal = parseFloat(manualForm.calories), pro = parseFloat(manualForm.protein);
    if (!manualForm.name.trim() || isNaN(cal) || isNaN(pro)) return;
    const entry = { name: manualForm.name.trim(), calories: Math.round(cal), protein: Math.round(pro) };
    addEntry(entry);
    if (manualForm.saveFav) addFavorite(entry);
    setManualForm({ name: "", calories: "", protein: "", saveFav: false });
    setShowManual(false);
  };

  const handleAddFavorite = () => {
    const cal = parseFloat(favForm.calories), pro = parseFloat(favForm.protein);
    if (!favForm.name.trim() || isNaN(cal) || isNaN(pro)) return;
    addFavorite({ name: favForm.name.trim(), calories: Math.round(cal), protein: Math.round(pro) });
    setFavForm({ name: "", calories: "", protein: "" });
    setShowAddFavorite(false);
  };

  const handleSuggest = async () => {
    setSuggesting(true); setSuggestError(""); setSuggestions(null);
    const remCal = Math.max(goals.calories - consumedCal, 0);
    const remPro = Math.max(goals.protein - consumedProtein, 0);
    try {
      const result = await callClaude(
        `I have ${remCal} calories and ${remPro}g protein remaining today out of daily goals of ${goals.calories} cal / ${goals.protein}g protein. ` +
        `Suggest 3 distinct meal ideas that fit well within these remaining amounts, favoring higher protein density. ` +
        `Respond with ONLY raw JSON, no markdown, in this exact shape: ` +
        `[{"name": "meal name", "calories": number, "protein": number, "note": "one short sentence, under 12 words"}]`
      );
      if (!Array.isArray(result)) throw new Error("bad shape");
      setSuggestions(result);
    } catch (e) {
      setSuggestError("Couldn't generate ideas right now — try again.");
    } finally {
      setSuggesting(false);
    }
  };

  const handleScanFile = async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = ""; // reset so the same file can be picked again later
    if (!file) return;
    setScanning(true); setScanError("");
    try {
      const base64 = await fileToBase64(file);
      const mediaType = file.type || "image/jpeg";
      const result = await callClaudeVision(base64, mediaType,
        `This photo shows a food product's barcode and/or nutrition facts label. ` +
        `Identify the product name and, using the nutrition facts panel if visible (or your knowledge of the product if only a barcode/brand is visible), ` +
        `estimate calories and protein for a single typical serving. ` +
        `Respond with ONLY raw JSON, no markdown, no preamble, in this exact shape: ` +
        `{"name": "product name (include serving size if known, e.g. 'Greek Yogurt, 1 cup')", "calories": number, "protein": number}. ` +
        `If you cannot read the image clearly, still make your best estimate.`
      );
      if (typeof result.calories !== "number" || typeof result.protein !== "number") throw new Error("bad shape");
      // Pre-fill manual entry for review before logging rather than auto-adding an estimate
      setManualForm({ name: result.name || "Scanned item", calories: String(Math.round(result.calories)), protein: String(Math.round(result.protein)), saveFav: false });
      setShowManual(true);
    } catch (e2) {
      setScanError("Couldn't read that photo — try a clearer shot of the label, or enter it manually.");
    } finally {
      setScanning(false);
    }
  };

  if (!loaded) {
    return <div style={{ background: COLORS.bg, minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <Loader2 color={COLORS.chalkDim} className="animate-spin" size={24} />
    </div>;
  }

  return (
    <div style={{ background: COLORS.bg, minHeight: "100vh", color: COLORS.chalk, paddingBottom: 100 }}>
      {/* Header */}
      <div style={{ padding: "20px 16px 12px", borderBottom: `1px solid ${COLORS.line}` }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ ...display, fontSize: 20, letterSpacing: "0.08em" }}>PLATE LOG</div>
          <button onClick={() => setShowSettings(true)} style={{ background: "none", border: "none", color: COLORS.chalkDim, cursor: "pointer", padding: 4 }}>
            <Settings size={20} />
          </button>
        </div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 16, marginTop: 10 }}>
          <button onClick={() => shiftDay(-1)} style={{ background: "none", border: "none", color: COLORS.chalkDim, cursor: "pointer" }}><ChevronLeft size={18} /></button>
          <div style={{ ...mono, fontSize: 13, letterSpacing: "0.1em", color: COLORS.chalkDim, minWidth: 140, textAlign: "center" }}>{fmtHeader(date)}</div>
          <button onClick={() => shiftDay(1)} style={{ background: "none", border: "none", color: COLORS.chalkDim, cursor: "pointer" }}><ChevronRight size={18} /></button>
        </div>
      </div>

      {/* Stats */}
      <div style={{ display: "flex", gap: 10, padding: 16 }}>
        <StatCard label="CALORIES" consumed={consumedCal} goal={goals.calories} color={COLORS.cal} overColor={COLORS.danger} unit="" />
        <StatCard label="PROTEIN" consumed={consumedProtein} goal={goals.protein} color={COLORS.protein} overColor={COLORS.danger} unit="g" />
      </div>

      {/* Suggest button */}
      <div style={{ padding: "0 16px 16px" }}>
        <button onClick={handleSuggest} disabled={suggesting} style={{
          width: "100%", background: COLORS.surfaceRaised, border: `1px solid ${COLORS.line}`, borderRadius: 8,
          padding: "10px 14px", color: COLORS.chalk, ...mono, fontSize: 12, letterSpacing: "0.08em",
          display: "flex", alignItems: "center", justifyContent: "center", gap: 8, cursor: "pointer"
        }}>
          {suggesting ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} color={COLORS.protein} />}
          {suggesting ? "THINKING..." : "SUGGEST A MEAL FOR MY REMAINING MACROS"}
        </button>
        {suggestError && <div style={{ color: COLORS.danger, fontSize: 12, marginTop: 6 }}>{suggestError}</div>}
        {suggestions && (
          <div style={{ marginTop: 10, display: "flex", flexDirection: "column", gap: 8 }}>
            {suggestions.map((s, i) => (
              <div key={i} style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}`, borderRadius: 8, padding: 12 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                  <div>
                    <div style={{ fontSize: 14, fontWeight: 600 }}>{s.name}</div>
                    <div style={{ ...mono, fontSize: 11, color: COLORS.chalkDim, marginTop: 3 }}>{s.calories} cal · {s.protein}g protein</div>
                    {s.note && <div style={{ fontSize: 12, color: COLORS.chalkDim, marginTop: 4 }}>{s.note}</div>}
                  </div>
                  <button onClick={() => addEntry({ name: s.name, calories: Math.round(s.calories), protein: Math.round(s.protein) })}
                    style={{ background: COLORS.proteinSoft, border: "none", borderRadius: 6, color: COLORS.chalk, padding: "6px 10px", ...mono, fontSize: 11, cursor: "pointer", flexShrink: 0 }}>
                    LOG
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Scan barcode / label */}
      <div style={{ padding: "0 16px 16px" }}>
        <input ref={fileInputRef} type="file" accept="image/*" capture="environment" onChange={handleScanFile} style={{ display: "none" }} />
        <button onClick={() => fileInputRef.current && fileInputRef.current.click()} disabled={scanning} style={{
          width: "100%", background: COLORS.surfaceRaised, border: `1px solid ${COLORS.line}`, borderRadius: 8,
          padding: "10px 14px", color: COLORS.chalk, ...mono, fontSize: 12, letterSpacing: "0.08em",
          display: "flex", alignItems: "center", justifyContent: "center", gap: 8, cursor: "pointer"
        }}>
          {scanning ? <Loader2 size={14} className="animate-spin" /> : <Camera size={14} color={COLORS.cal} />}
          {scanning ? "READING LABEL..." : "SCAN BARCODE OR NUTRITION LABEL"}
        </button>
        {scanError && <div style={{ color: COLORS.danger, fontSize: 12, marginTop: 6 }}>{scanError}</div>}
      </div>

      {/* Saved meals */}
      <div style={{ padding: "0 16px 16px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
          <div style={{ ...mono, fontSize: 11, color: COLORS.chalkDim, letterSpacing: "0.12em" }}>SAVED MEALS</div>
          <button onClick={() => setShowAddFavorite(true)} style={{ background: "none", border: "none", color: COLORS.chalkDim, cursor: "pointer", ...mono, fontSize: 11, letterSpacing: "0.06em", display: "flex", alignItems: "center", gap: 4 }}>
            <Plus size={12} /> ADD
          </button>
        </div>
        {favLoaded && favorites.length === 0 && (
          <div style={{ color: COLORS.chalkDim, fontSize: 12, padding: "12px 0" }}>
            No saved meals yet. Save one from manual entry, or add one directly.
          </div>
        )}
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          {favorites.map(f => (
            <div key={f.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", background: COLORS.surface, border: `1px solid ${COLORS.line}`, borderRadius: 8, padding: "8px 10px" }}>
              <button onClick={() => logFavorite(f)} style={{ background: "none", border: "none", color: COLORS.chalk, cursor: "pointer", textAlign: "left", flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: 10 }}>
                <div style={{ background: COLORS.calSoft, borderRadius: 6, padding: 6, display: "flex" }}>
                  <Plus size={14} color={COLORS.chalk} />
                </div>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 13, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{f.name}</div>
                  <div style={{ ...mono, fontSize: 11, color: COLORS.chalkDim, marginTop: 1 }}>{f.calories} cal · {f.protein}g pro</div>
                </div>
              </button>
              <button onClick={() => removeFavorite(f.id)} style={{ background: "none", border: "none", color: COLORS.chalkDim, cursor: "pointer", padding: 4, flexShrink: 0 }}>
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Ledger */}
      <div style={{ padding: "0 16px" }}>
        <div style={{ ...mono, fontSize: 11, color: COLORS.chalkDim, letterSpacing: "0.12em", marginBottom: 8 }}>LOGGED — {entries.length}</div>
        {entries.length === 0 && (
          <div style={{ color: COLORS.chalkDim, fontSize: 13, padding: "20px 0", textAlign: "center", border: `1px dashed ${COLORS.line}`, borderRadius: 8 }}>
            Nothing logged yet. Describe a meal below to get started.
          </div>
        )}
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          {entries.map(e => (
            <div key={e.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", background: COLORS.surface, border: `1px solid ${COLORS.line}`, borderRadius: 8, padding: "10px 12px" }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 14, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{e.name}</div>
                <div style={{ ...mono, fontSize: 11, color: COLORS.chalkDim, marginTop: 2 }}>{e.time}</div>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 12, flexShrink: 0 }}>
                <div style={{ ...mono, fontSize: 12, textAlign: "right" }}>
                  <div style={{ color: COLORS.cal }}>{e.calories} cal</div>
                  <div style={{ color: COLORS.protein }}>{e.protein}g pro</div>
                </div>
                <button onClick={() => deleteEntry(e.id)} style={{ background: "none", border: "none", color: COLORS.chalkDim, cursor: "pointer", padding: 4 }}>
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Sticky add bar */}
      <div style={{ position: "fixed", bottom: 0, left: 0, right: 0, background: COLORS.bg, borderTop: `1px solid ${COLORS.line}`, padding: 12 }}>
        {parseError && <div style={{ color: COLORS.danger, fontSize: 12, marginBottom: 6 }}>{parseError}</div>}
        <div style={{ display: "flex", gap: 8 }}>
          <input
            value={quickText}
            onChange={e => setQuickText(e.target.value)}
            onKeyDown={e => { if (e.key === "Enter" && !parsing) handleQuickAdd(); }}
            placeholder="Describe a meal — e.g. 2 eggs and toast"
            style={{ flex: 1, background: COLORS.surface, border: `1px solid ${COLORS.line}`, borderRadius: 8, padding: "10px 12px", color: COLORS.chalk, fontSize: 14, outline: "none" }}
          />
          <button onClick={handleQuickAdd} disabled={parsing || !quickText.trim()} style={{
            background: COLORS.cal, border: "none", borderRadius: 8, width: 44, display: "flex", alignItems: "center", justifyContent: "center",
            cursor: parsing ? "default" : "pointer", opacity: parsing || !quickText.trim() ? 0.6 : 1
          }}>
            {parsing ? <Loader2 size={18} color={COLORS.chalk} className="animate-spin" /> : <Plus size={18} color={COLORS.chalk} />}
          </button>
        </div>
        <button onClick={() => setShowManual(true)} style={{ background: "none", border: "none", color: COLORS.chalkDim, ...mono, fontSize: 11, marginTop: 8, cursor: "pointer", letterSpacing: "0.06em" }}>
          + ENTER NUMBERS MANUALLY
        </button>
      </div>

      {/* Settings modal */}
      {showSettings && (
        <Modal onClose={() => setShowSettings(false)} title="DAILY GOALS">
          <GoalEditor goals={goals} onSave={(g) => { persistGoals(g); setShowSettings(false); }} />
        </Modal>
      )}

      {/* Manual add modal */}
      {showManual && (
        <Modal onClose={() => setShowManual(false)} title="MANUAL ENTRY">
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <Field label="MEAL NAME" value={manualForm.name} onChange={v => setManualForm(f => ({ ...f, name: v }))} />
            <Field label="CALORIES" value={manualForm.calories} onChange={v => setManualForm(f => ({ ...f, calories: v }))} type="number" />
            <Field label="PROTEIN (g)" value={manualForm.protein} onChange={v => setManualForm(f => ({ ...f, protein: v }))} type="number" />
            <label style={{ display: "flex", alignItems: "center", gap: 8, ...mono, fontSize: 12, color: COLORS.chalkDim, cursor: "pointer" }}>
              <input type="checkbox" checked={manualForm.saveFav} onChange={e => setManualForm(f => ({ ...f, saveFav: e.target.checked }))} />
              ALSO SAVE AS A QUICK-LOG MEAL
            </label>
            <button onClick={handleManualAdd} style={{ background: COLORS.cal, border: "none", borderRadius: 8, padding: "10px", color: COLORS.chalk, ...mono, fontSize: 12, cursor: "pointer", marginTop: 4 }}>
              ADD TO LOG
            </button>
          </div>
        </Modal>
      )}

      {/* Add favorite modal */}
      {showAddFavorite && (
        <Modal onClose={() => setShowAddFavorite(false)} title="ADD SAVED MEAL">
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <Field label="MEAL NAME" value={favForm.name} onChange={v => setFavForm(f => ({ ...f, name: v }))} />
            <Field label="CALORIES" value={favForm.calories} onChange={v => setFavForm(f => ({ ...f, calories: v }))} type="number" />
            <Field label="PROTEIN (g)" value={favForm.protein} onChange={v => setFavForm(f => ({ ...f, protein: v }))} type="number" />
            <button onClick={handleAddFavorite} style={{ background: COLORS.protein, border: "none", borderRadius: 8, padding: "10px", color: COLORS.chalk, ...mono, fontSize: 12, cursor: "pointer", marginTop: 4 }}>
              SAVE MEAL
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function Modal({ children, onClose, title }) {
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "flex-end", justifyContent: "center", zIndex: 50 }} onClick={onClose}>
      <div onClick={e => e.stopPropagation()} style={{ background: COLORS.surfaceRaised, borderTopLeftRadius: 16, borderTopRightRadius: 16, padding: 20, width: "100%", maxWidth: 480, borderTop: `1px solid ${COLORS.line}` }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <div style={{ ...mono, fontSize: 12, letterSpacing: "0.1em", color: COLORS.chalkDim }}>{title}</div>
          <button onClick={onClose} style={{ background: "none", border: "none", color: COLORS.chalkDim, cursor: "pointer" }}><X size={18} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

function Field({ label, value, onChange, type = "text" }) {
  return (
    <div>
      <div style={{ ...mono, fontSize: 10, color: COLORS.chalkDim, letterSpacing: "0.08em", marginBottom: 4 }}>{label}</div>
      <input type={type} value={value} onChange={e => onChange(e.target.value)}
        style={{ width: "100%", background: COLORS.surface, border: `1px solid ${COLORS.line}`, borderRadius: 8, padding: "10px 12px", color: COLORS.chalk, fontSize: 14, outline: "none", boxSizing: "border-box" }} />
    </div>
  );
}

function GoalEditor({ goals, onSave }) {
  const [cal, setCal] = useState(String(goals.calories));
  const [pro, setPro] = useState(String(goals.protein));
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <Field label="DAILY CALORIE GOAL" value={cal} onChange={setCal} type="number" />
      <Field label="DAILY PROTEIN GOAL (g)" value={pro} onChange={setPro} type="number" />
      <button onClick={() => {
        const c = parseFloat(cal), p = parseFloat(pro);
        if (!isNaN(c) && !isNaN(p)) onSave({ calories: Math.round(c), protein: Math.round(p) });
      }} style={{ background: COLORS.protein, border: "none", borderRadius: 8, padding: "10px", color: COLORS.chalk, ...mono, fontSize: 12, cursor: "pointer", marginTop: 4 }}>
        SAVE GOALS
      </button>
    </div>
  );
}
