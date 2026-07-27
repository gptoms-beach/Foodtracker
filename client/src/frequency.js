import { readJSON, writeJSON } from "./storage.js";
import { normalizeName } from "./utils.js";

const MIN_COUNT_TO_SURFACE = 2;

export function bumpFrequency(entry) {
  const freq = readJSON("frequency", {});
  const key = normalizeName(entry.name);
  const prior = freq[key];
  freq[key] = {
    name: entry.name,
    calories: entry.calories,
    protein: entry.protein,
    count: (prior?.count || 0) + 1,
    lastLoggedAt: Date.now(),
  };
  writeJSON("frequency", freq);
  return freq;
}

export function topFrequent(freqMap, excludeNames, limit = 5) {
  const excluded = new Set(excludeNames.map(normalizeName));
  return Object.entries(freqMap)
    .filter(([key, v]) => v.count >= MIN_COUNT_TO_SURFACE && !excluded.has(key))
    .sort((a, b) => b[1].count - a[1].count || b[1].lastLoggedAt - a[1].lastLoggedAt)
    .slice(0, limit)
    .map(([key, v]) => ({ id: key, ...v }));
}
