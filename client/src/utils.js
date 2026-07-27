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

export function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result.split(",")[1]);
    r.onerror = () => reject(new Error("Read failed"));
    r.readAsDataURL(file);
  });
}
