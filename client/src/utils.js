export function todayKey(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function fmtHeader(d) {
  const today = todayKey();
  const key = todayKey(d);
  if (key === today) return "TODAY";
  const yest = new Date();
  yest.setDate(yest.getDate() - 1);
  if (key === todayKey(yest)) return "YESTERDAY";
  return d
    .toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })
    .toUpperCase();
}

export function uid() {
  return Math.random().toString(36).slice(2, 10);
}

export function dateWithOffset(d, deltaDays) {
  const next = new Date(d);
  next.setDate(next.getDate() + deltaDays);
  return next;
}

export function normalizeName(name) {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

export const MEAL_TYPES = ["breakfast", "lunch", "dinner", "snack"];

export const MEAL_LABELS = {
  breakfast: "BREAKFAST",
  lunch: "LUNCH",
  dinner: "DINNER",
  snack: "SNACK",
};

export function autoMealType(d = new Date()) {
  const h = d.getHours();
  if (h < 11) return "breakfast";
  if (h < 15) return "lunch";
  if (h < 17) return "snack";
  if (h < 21) return "dinner";
  return "snack";
}

export function nextMealType(current) {
  const i = MEAL_TYPES.indexOf(current);
  return MEAL_TYPES[(i + 1) % MEAL_TYPES.length];
}

export function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result.split(",")[1]);
    r.onerror = () => reject(new Error("Read failed"));
    r.readAsDataURL(file);
  });
}
