import React, { useState, useEffect, useCallback, useMemo, Suspense, lazy } from "react";
import { ChevronLeft, ChevronRight, Plus, Settings, Trash2, Sparkles, Loader2, Camera, RotateCcw, UtensilsCrossed } from "lucide-react";
import { COLORS, mono, display } from "./theme.js";
import { todayKey, fmtHeader, uid, fileToBase64, dateWithOffset, MEAL_TYPES, MEAL_LABELS, autoMealType, nextMealType } from "./utils.js";
import { readJSON, writeJSON } from "./storage.js";
import { bumpFrequency, topFrequent } from "./frequency.js";
import { getWeeklyAverage } from "./stats.js";
import { parseMeal, suggestMeals, scanLabel } from "./api.js";
import StatCard from "./components/StatCard.jsx";
import Modal from "./components/Modal.jsx";
import Field from "./components/Field.jsx";
import GoalEditor from "./components/GoalEditor.jsx";
import EntryRow from "./components/EntryRow.jsx";
import MealTypePicker from "./components/MealTypePicker.jsx";
import Toast from "./components/Toast.jsx";

// The barcode decoder library is sizeable and only needed once someone opens
// the scanner, so keep it out of the main bundle.
const ScannerModal = lazy(() => import("./components/ScannerModal.jsx"));

const DEFAULT_GOALS = { calories: 2200, protein: 180 };
const EMPTY_MANUAL_FORM = { name: "", calories: "", protein: "", mealType: null, eatingOut: false, restaurant: "", saveFav: false };

export default function App() {
  const [date, setDate] = useState(new Date());
  const [goals, setGoals] = useState(() => readJSON("settings", DEFAULT_GOALS));
  const [entries, setEntries] = useState([]);
  const [frequency, setFrequency] = useState(() => readJSON("frequency", {}));
  const [showSettings, setShowSettings] = useState(false);
  const [showManual, setShowManual] = useState(false);
  const [quickText, setQuickText] = useState("");
  const [parsing, setParsing] = useState(false);
  const [parseError, setParseError] = useState("");
  const [eatingOut, setEatingOut] = useState(false);
  const [restaurant, setRestaurant] = useState("");
  const [suggestions, setSuggestions] = useState(null);
  const [suggesting, setSuggesting] = useState(false);
  const [suggestError, setSuggestError] = useState("");
  const [manualForm, setManualForm] = useState(EMPTY_MANUAL_FORM);
  const [favorites, setFavorites] = useState(() => readJSON("favorites", []));
  const [showAddFavorite, setShowAddFavorite] = useState(false);
  const [favForm, setFavForm] = useState({ name: "", calories: "", protein: "" });
  const [showScanner, setShowScanner] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState("");
  const [toast, setToast] = useState(null); // { message, onUndo }
  const fileInputRef = React.useRef(null);
  const toastTimerRef = React.useRef(null);

  const dayKey = todayKey(date);
  const prevDayKey = todayKey(dateWithOffset(date, -1));

  // load day entries whenever date changes
  useEffect(() => {
    setEntries(readJSON(`log:${dayKey}`, []));
  }, [dayKey]);

  const persistEntries = useCallback(
    (next) => {
      setEntries(next);
      writeJSON(`log:${dayKey}`, next);
    },
    [dayKey]
  );

  const persistGoals = (next) => {
    setGoals(next);
    writeJSON("settings", next);
  };

  const persistFavorites = (next) => {
    setFavorites(next);
    writeJSON("favorites", next);
  };

  const showToast = (message, onUndo) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ message, onUndo });
    toastTimerRef.current = setTimeout(() => setToast(null), 5000);
  };
  const dismissToast = () => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast(null);
  };

  const addFavorite = (fav) => persistFavorites([...favorites, { id: uid(), ...fav }]);
  const removeFavorite = (id) => {
    const idx = favorites.findIndex((f) => f.id === id);
    if (idx === -1) return;
    const removed = favorites[idx];
    persistFavorites(favorites.filter((f) => f.id !== id));
    showToast(`"${removed.name}" removed from saved meals`, () => {
      setFavorites((current) => {
        const restored = [...current.slice(0, idx), removed, ...current.slice(idx)];
        writeJSON("favorites", restored);
        return restored;
      });
    });
  };
  const logFavorite = (fav) => addEntry({ name: fav.name, calories: fav.calories, protein: fav.protein });

  const consumedCal = entries.reduce((s, e) => s + e.calories, 0);
  const consumedProtein = entries.reduce((s, e) => s + e.protein, 0);

  // `entries` isn't read directly, but today's entries live in the same
  // storage getWeeklyAverage reads — recompute whenever they change.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const weeklyAvg = useMemo(() => getWeeklyAverage(date), [date, entries]);

  const addEntry = (entry) => {
    const withDefaults = {
      id: uid(),
      time: new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }),
      mealType: autoMealType(),
      eatingOut: false,
      restaurant: "",
      ...entry,
    };
    persistEntries([...entries, withDefaults]);
    setFrequency(bumpFrequency(withDefaults));
    return withDefaults;
  };

  const deleteEntry = (id) => {
    const idx = entries.findIndex((e) => e.id === id);
    if (idx === -1) return;
    const removed = entries[idx];
    const removedDayKey = dayKey;
    persistEntries(entries.filter((e) => e.id !== id));
    showToast(`"${removed.name}" deleted`, () => {
      const current = readJSON(`log:${removedDayKey}`, []);
      const restored = [...current.slice(0, idx), removed, ...current.slice(idx)];
      writeJSON(`log:${removedDayKey}`, restored);
      if (dayKey === removedDayKey) setEntries(restored);
    });
  };

  const cycleMeal = (id) => {
    persistEntries(entries.map((e) => (e.id === id ? { ...e, mealType: nextMealType(e.mealType || "snack") } : e)));
  };

  const shiftDay = (delta) => {
    setDate((d) => dateWithOffset(d, delta));
  };

  const prevDayEntries = readJSON(`log:${prevDayKey}`, []);
  const copyPrevDay = () => {
    if (prevDayEntries.length === 0) return;
    const copied = prevDayEntries.map((e) => ({ ...e, id: uid() }));
    persistEntries([...entries, ...copied]);
    let freq = readJSON("frequency", {});
    copied.forEach((e) => {
      freq = bumpFrequency(e);
    });
    setFrequency(freq);
  };

  const quickAccess = useMemo(
    () => topFrequent(frequency, favorites.map((f) => f.name)),
    [frequency, favorites]
  );

  const handleQuickAdd = async () => {
    if (!quickText.trim()) return;
    setParsing(true);
    setParseError("");
    try {
      const result = await parseMeal(quickText, { eatingOut, restaurant: restaurant.trim() });
      addEntry({
        name: result.name || quickText,
        calories: Math.round(result.calories),
        protein: Math.round(result.protein),
        eatingOut,
        restaurant: eatingOut ? restaurant.trim() : "",
      });
      setQuickText("");
      setEatingOut(false);
      setRestaurant("");
    } catch (_e) {
      setParseError("Couldn't estimate that meal — try rephrasing or use manual entry.");
    } finally {
      setParsing(false);
    }
  };

  const handleManualAdd = () => {
    const cal = parseFloat(manualForm.calories);
    const pro = parseFloat(manualForm.protein);
    if (!manualForm.name.trim() || isNaN(cal) || isNaN(pro)) return;
    const entry = {
      name: manualForm.name.trim(),
      calories: Math.round(cal),
      protein: Math.round(pro),
      mealType: manualForm.mealType || autoMealType(),
      eatingOut: manualForm.eatingOut,
      restaurant: manualForm.eatingOut ? manualForm.restaurant.trim() : "",
    };
    addEntry(entry);
    if (manualForm.saveFav) addFavorite({ name: entry.name, calories: entry.calories, protein: entry.protein });
    setManualForm(EMPTY_MANUAL_FORM);
    setShowManual(false);
  };

  const handleAddFavorite = () => {
    const cal = parseFloat(favForm.calories);
    const pro = parseFloat(favForm.protein);
    if (!favForm.name.trim() || isNaN(cal) || isNaN(pro)) return;
    addFavorite({ name: favForm.name.trim(), calories: Math.round(cal), protein: Math.round(pro) });
    setFavForm({ name: "", calories: "", protein: "" });
    setShowAddFavorite(false);
  };

  const handleSuggest = async () => {
    setSuggesting(true);
    setSuggestError("");
    setSuggestions(null);
    try {
      const result = await suggestMeals({
        remainingCalories: Math.max(goals.calories - consumedCal, 0),
        remainingProtein: Math.max(goals.protein - consumedProtein, 0),
        goalCalories: goals.calories,
        goalProtein: goals.protein,
      });
      setSuggestions(result);
    } catch (_e) {
      setSuggestError("Couldn't generate ideas right now — try again.");
    } finally {
      setSuggesting(false);
    }
  };

  const handleScanFile = async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = ""; // reset so the same file can be picked again later
    if (!file) return;
    setScanning(true);
    setScanError("");
    try {
      const base64 = await fileToBase64(file);
      const result = await scanLabel({ image: base64, mediaType: file.type || "image/jpeg" });
      setManualForm({
        ...EMPTY_MANUAL_FORM,
        name: result.name || "Scanned item",
        calories: String(Math.round(result.calories)),
        protein: String(Math.round(result.protein)),
      });
      setShowManual(true);
    } catch (_e) {
      setScanError("Couldn't read that photo — try a clearer shot of the label, or enter it manually.");
    } finally {
      setScanning(false);
    }
  };

  const handleBarcodeResult = (product) => {
    setShowScanner(false);
    const label = product.perServing === false ? `${product.name} (per 100g — adjust for your serving)` : product.name;
    setManualForm({
      ...EMPTY_MANUAL_FORM,
      name: label,
      calories: String(Math.round(product.calories)),
      protein: String(Math.round(product.protein)),
    });
    setShowManual(true);
  };

  const handleScannerPhotoFallback = () => {
    setShowScanner(false);
    fileInputRef.current && fileInputRef.current.click();
  };

  return (
    <div style={{ background: COLORS.bg, minHeight: "100vh", color: COLORS.chalk, paddingBottom: "calc(100px + env(safe-area-inset-bottom))" }}>
      {/* Header */}
      <div style={{ padding: "calc(20px + env(safe-area-inset-top)) 16px 12px", borderBottom: `1px solid ${COLORS.line}` }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ ...display, fontSize: 20, letterSpacing: "0.08em" }}>PLATE LOG</div>
          <button
            onClick={() => setShowSettings(true)}
            style={{ background: "none", border: "none", color: COLORS.chalkDim, cursor: "pointer", padding: 4 }}
          >
            <Settings size={20} />
          </button>
        </div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 16, marginTop: 10 }}>
          <button onClick={() => shiftDay(-1)} style={{ background: "none", border: "none", color: COLORS.chalkDim, cursor: "pointer" }}>
            <ChevronLeft size={18} />
          </button>
          <div style={{ ...mono, fontSize: 13, letterSpacing: "0.1em", color: COLORS.chalkDim, minWidth: 140, textAlign: "center" }}>
            {fmtHeader(date)}
          </div>
          <button onClick={() => shiftDay(1)} style={{ background: "none", border: "none", color: COLORS.chalkDim, cursor: "pointer" }}>
            <ChevronRight size={18} />
          </button>
        </div>
      </div>

      {/* Stats */}
      <div style={{ display: "flex", gap: 10, padding: 16 }}>
        <StatCard
          label="CALORIES"
          consumed={consumedCal}
          goal={goals.calories}
          color={COLORS.cal}
          overColor={COLORS.danger}
          unit=""
          avg={weeklyAvg ? { value: weeklyAvg.calories, days: weeklyAvg.days } : null}
        />
        <StatCard
          label="PROTEIN"
          consumed={consumedProtein}
          goal={goals.protein}
          color={COLORS.protein}
          overColor={COLORS.danger}
          unit="g"
          avg={weeklyAvg ? { value: weeklyAvg.protein, days: weeklyAvg.days } : null}
        />
      </div>

      {/* Suggest button */}
      <div style={{ padding: "0 16px 16px" }}>
        <button
          onClick={handleSuggest}
          disabled={suggesting}
          style={{
            width: "100%",
            background: COLORS.surfaceRaised,
            border: `1px solid ${COLORS.line}`,
            borderRadius: 8,
            padding: "10px 14px",
            color: COLORS.chalk,
            ...mono,
            fontSize: 12,
            letterSpacing: "0.08em",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            cursor: "pointer",
          }}
        >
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
                    <div style={{ ...mono, fontSize: 11, color: COLORS.chalkDim, marginTop: 3 }}>
                      {s.calories} cal · {s.protein}g protein
                    </div>
                    {s.note && <div style={{ fontSize: 12, color: COLORS.chalkDim, marginTop: 4 }}>{s.note}</div>}
                  </div>
                  <button
                    onClick={() => addEntry({ name: s.name, calories: Math.round(s.calories), protein: Math.round(s.protein) })}
                    style={{
                      background: COLORS.proteinSoft,
                      border: "none",
                      borderRadius: 6,
                      color: COLORS.chalk,
                      padding: "6px 10px",
                      ...mono,
                      fontSize: 11,
                      cursor: "pointer",
                      flexShrink: 0,
                    }}
                  >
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
        <button
          onClick={() => setShowScanner(true)}
          disabled={scanning}
          style={{
            width: "100%",
            background: COLORS.surfaceRaised,
            border: `1px solid ${COLORS.line}`,
            borderRadius: 8,
            padding: "10px 14px",
            color: COLORS.chalk,
            ...mono,
            fontSize: 12,
            letterSpacing: "0.08em",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            cursor: "pointer",
          }}
        >
          {scanning ? <Loader2 size={14} className="animate-spin" /> : <Camera size={14} color={COLORS.cal} />}
          {scanning ? "READING LABEL..." : "SCAN ITEM"}
        </button>
        {scanError && <div style={{ color: COLORS.danger, fontSize: 12, marginTop: 6 }}>{scanError}</div>}
      </div>

      {/* Frequency-based quick access */}
      {quickAccess.length > 0 && (
        <div style={{ padding: "0 16px 16px" }}>
          <div style={{ ...mono, fontSize: 11, color: COLORS.chalkDim, letterSpacing: "0.12em", marginBottom: 8 }}>QUICK ADD</div>
          <div style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 2 }}>
            {quickAccess.map((f) => (
              <button
                key={f.id}
                onClick={() => logFavorite(f)}
                style={{
                  flexShrink: 0,
                  background: COLORS.surface,
                  border: `1px solid ${COLORS.line}`,
                  borderRadius: 20,
                  padding: "8px 14px",
                  color: COLORS.chalk,
                  fontSize: 12,
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                }}
              >
                {f.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Saved meals */}
      <div style={{ padding: "0 16px 16px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
          <div style={{ ...mono, fontSize: 11, color: COLORS.chalkDim, letterSpacing: "0.12em" }}>SAVED MEALS</div>
          <button
            onClick={() => setShowAddFavorite(true)}
            style={{
              background: "none",
              border: "none",
              color: COLORS.chalkDim,
              cursor: "pointer",
              ...mono,
              fontSize: 11,
              letterSpacing: "0.06em",
              display: "flex",
              alignItems: "center",
              gap: 4,
            }}
          >
            <Plus size={12} /> ADD
          </button>
        </div>
        {favorites.length === 0 && (
          <div style={{ color: COLORS.chalkDim, fontSize: 12, padding: "12px 0" }}>
            No saved meals yet. Save one from manual entry, or add one directly.
          </div>
        )}
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          {favorites.map((f) => (
            <div
              key={f.id}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                background: COLORS.surface,
                border: `1px solid ${COLORS.line}`,
                borderRadius: 8,
                padding: "8px 10px",
              }}
            >
              <button
                onClick={() => logFavorite(f)}
                style={{
                  background: "none",
                  border: "none",
                  color: COLORS.chalk,
                  cursor: "pointer",
                  textAlign: "left",
                  flex: 1,
                  minWidth: 0,
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                }}
              >
                <div style={{ background: COLORS.calSoft, borderRadius: 6, padding: 6, display: "flex" }}>
                  <Plus size={14} color={COLORS.chalk} />
                </div>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 13, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{f.name}</div>
                  <div style={{ ...mono, fontSize: 11, color: COLORS.chalkDim, marginTop: 1 }}>
                    {f.calories} cal · {f.protein}g pro
                  </div>
                </div>
              </button>
              <button
                onClick={() => removeFavorite(f.id)}
                style={{ background: "none", border: "none", color: COLORS.chalkDim, cursor: "pointer", padding: 4, flexShrink: 0 }}
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Ledger */}
      <div style={{ padding: "0 16px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
          <div style={{ ...mono, fontSize: 11, color: COLORS.chalkDim, letterSpacing: "0.12em" }}>LOGGED — {entries.length}</div>
          {prevDayEntries.length > 0 && (
            <button
              onClick={copyPrevDay}
              style={{
                background: "none",
                border: "none",
                color: COLORS.chalkDim,
                cursor: "pointer",
                ...mono,
                fontSize: 11,
                letterSpacing: "0.06em",
                display: "flex",
                alignItems: "center",
                gap: 4,
              }}
            >
              <RotateCcw size={12} /> {fmtHeader(date) === "TODAY" ? "COPY YESTERDAY" : "COPY PREVIOUS DAY"}
            </button>
          )}
        </div>
        {entries.length === 0 && (
          <div
            style={{
              color: COLORS.chalkDim,
              fontSize: 13,
              padding: "20px 16px",
              textAlign: "center",
              border: `1px dashed ${COLORS.line}`,
              borderRadius: 8,
              display: "flex",
              flexDirection: "column",
              gap: 10,
              alignItems: "center",
            }}
          >
            <span>Nothing logged yet. Describe a meal below to get started.</span>
            {prevDayEntries.length > 0 && (
              <button
                onClick={copyPrevDay}
                style={{
                  background: COLORS.surfaceRaised,
                  border: `1px solid ${COLORS.line}`,
                  borderRadius: 6,
                  padding: "8px 14px",
                  color: COLORS.chalk,
                  ...mono,
                  fontSize: 11,
                  letterSpacing: "0.06em",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                }}
              >
                <RotateCcw size={12} /> {fmtHeader(date) === "TODAY" ? "COPY YESTERDAY'S LOG" : "COPY PREVIOUS DAY'S LOG"}
              </button>
            )}
          </div>
        )}
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {MEAL_TYPES.map((mt) => {
            const group = entries.filter((e) => (e.mealType || "snack") === mt);
            if (group.length === 0) return null;
            return (
              <div key={mt}>
                <div style={{ ...mono, fontSize: 10, color: COLORS.chalkDim, letterSpacing: "0.1em", marginBottom: 6 }}>{MEAL_LABELS[mt]}</div>
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  {group.map((e) => (
                    <EntryRow key={e.id} entry={e} onCycleMeal={() => cycleMeal(e.id)} onDelete={() => deleteEntry(e.id)} />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Sticky add bar */}
      <div
        style={{
          position: "fixed",
          bottom: 0,
          left: 0,
          right: 0,
          background: COLORS.bg,
          borderTop: `1px solid ${COLORS.line}`,
          padding: "12px 12px calc(12px + env(safe-area-inset-bottom))",
        }}
      >
        {parseError && <div style={{ color: COLORS.danger, fontSize: 12, marginBottom: 6 }}>{parseError}</div>}
        <div style={{ display: "flex", gap: 8 }}>
          <button
            onClick={() => setEatingOut((v) => !v)}
            title="Eating out"
            style={{
              flexShrink: 0,
              width: 44,
              background: eatingOut ? COLORS.proteinSoft : COLORS.surface,
              border: `1px solid ${eatingOut ? COLORS.protein : COLORS.line}`,
              borderRadius: 8,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
            }}
          >
            <UtensilsCrossed size={16} color={eatingOut ? COLORS.chalk : COLORS.chalkDim} />
          </button>
          <input
            value={quickText}
            onChange={(e) => setQuickText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !parsing) handleQuickAdd();
            }}
            placeholder="Describe a meal — e.g. 2 eggs and toast"
            style={{
              flex: 1,
              background: COLORS.surface,
              border: `1px solid ${COLORS.line}`,
              borderRadius: 8,
              padding: "10px 12px",
              color: COLORS.chalk,
              fontSize: 14,
              outline: "none",
            }}
          />
          <button
            onClick={handleQuickAdd}
            disabled={parsing || !quickText.trim()}
            style={{
              background: COLORS.cal,
              border: "none",
              borderRadius: 8,
              width: 44,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: parsing ? "default" : "pointer",
              opacity: parsing || !quickText.trim() ? 0.6 : 1,
            }}
          >
            {parsing ? <Loader2 size={18} color={COLORS.chalk} className="animate-spin" /> : <Plus size={18} color={COLORS.chalk} />}
          </button>
        </div>
        {eatingOut && (
          <input
            value={restaurant}
            onChange={(e) => setRestaurant(e.target.value)}
            placeholder="Restaurant name (optional)"
            style={{
              width: "100%",
              boxSizing: "border-box",
              marginTop: 8,
              background: COLORS.surface,
              border: `1px solid ${COLORS.line}`,
              borderRadius: 8,
              padding: "8px 12px",
              color: COLORS.chalk,
              fontSize: 13,
              outline: "none",
            }}
          />
        )}
        <button
          onClick={() => setShowManual(true)}
          style={{ background: "none", border: "none", color: COLORS.chalkDim, ...mono, fontSize: 11, marginTop: 8, cursor: "pointer", letterSpacing: "0.06em" }}
        >
          + ENTER NUMBERS MANUALLY
        </button>
      </div>

      {/* Settings modal */}
      {showSettings && (
        <Modal onClose={() => setShowSettings(false)} title="DAILY GOALS">
          <GoalEditor
            goals={goals}
            onSave={(g) => {
              persistGoals(g);
              setShowSettings(false);
            }}
          />
        </Modal>
      )}

      {/* Manual add modal */}
      {showManual && (
        <Modal onClose={() => setShowManual(false)} title="MANUAL ENTRY">
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <Field label="MEAL NAME" value={manualForm.name} onChange={(v) => setManualForm((f) => ({ ...f, name: v }))} />
            <Field label="CALORIES" value={manualForm.calories} onChange={(v) => setManualForm((f) => ({ ...f, calories: v }))} type="number" />
            <Field label="PROTEIN (g)" value={manualForm.protein} onChange={(v) => setManualForm((f) => ({ ...f, protein: v }))} type="number" />
            <MealTypePicker value={manualForm.mealType || autoMealType()} onChange={(mt) => setManualForm((f) => ({ ...f, mealType: mt }))} />
            <label style={{ display: "flex", alignItems: "center", gap: 8, ...mono, fontSize: 12, color: COLORS.chalkDim, cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={manualForm.eatingOut}
                onChange={(e) => setManualForm((f) => ({ ...f, eatingOut: e.target.checked }))}
              />
              EATING OUT
            </label>
            {manualForm.eatingOut && (
              <Field label="RESTAURANT (OPTIONAL)" value={manualForm.restaurant} onChange={(v) => setManualForm((f) => ({ ...f, restaurant: v }))} />
            )}
            <label style={{ display: "flex", alignItems: "center", gap: 8, ...mono, fontSize: 12, color: COLORS.chalkDim, cursor: "pointer" }}>
              <input type="checkbox" checked={manualForm.saveFav} onChange={(e) => setManualForm((f) => ({ ...f, saveFav: e.target.checked }))} />
              ALSO SAVE AS A QUICK-LOG MEAL
            </label>
            <button
              onClick={handleManualAdd}
              style={{ background: COLORS.cal, border: "none", borderRadius: 8, padding: "10px", color: COLORS.chalk, ...mono, fontSize: 12, cursor: "pointer", marginTop: 4 }}
            >
              ADD TO LOG
            </button>
          </div>
        </Modal>
      )}

      {/* Add favorite modal */}
      {showAddFavorite && (
        <Modal onClose={() => setShowAddFavorite(false)} title="ADD SAVED MEAL">
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <Field label="MEAL NAME" value={favForm.name} onChange={(v) => setFavForm((f) => ({ ...f, name: v }))} />
            <Field label="CALORIES" value={favForm.calories} onChange={(v) => setFavForm((f) => ({ ...f, calories: v }))} type="number" />
            <Field label="PROTEIN (g)" value={favForm.protein} onChange={(v) => setFavForm((f) => ({ ...f, protein: v }))} type="number" />
            <button
              onClick={handleAddFavorite}
              style={{ background: COLORS.protein, border: "none", borderRadius: 8, padding: "10px", color: COLORS.chalk, ...mono, fontSize: 12, cursor: "pointer", marginTop: 4 }}
            >
              SAVE MEAL
            </button>
          </div>
        </Modal>
      )}

      {/* Barcode scanner */}
      {showScanner && (
        <Suspense fallback={null}>
          <ScannerModal onClose={() => setShowScanner(false)} onResult={handleBarcodeResult} onPhotoFallback={handleScannerPhotoFallback} />
        </Suspense>
      )}

      {/* Undo toast */}
      {toast && <Toast message={toast.message} onUndo={toast.onUndo} onDismiss={dismissToast} />}
    </div>
  );
}
