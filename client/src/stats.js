import { readJSON } from "./storage.js";
import { todayKey, dateWithOffset } from "./utils.js";

/** Trailing 7-day average, counting only days that have at least one entry. */
export function getWeeklyAverage(date) {
  let totalCal = 0;
  let totalPro = 0;
  let daysWithData = 0;
  for (let i = 0; i < 7; i++) {
    const key = todayKey(dateWithOffset(date, -i));
    const entries = readJSON(`log:${key}`, []);
    if (entries.length > 0) {
      daysWithData += 1;
      totalCal += entries.reduce((s, e) => s + e.calories, 0);
      totalPro += entries.reduce((s, e) => s + e.protein, 0);
    }
  }
  if (daysWithData === 0) return null;
  return {
    calories: totalCal / daysWithData,
    protein: totalPro / daysWithData,
    days: daysWithData,
  };
}
