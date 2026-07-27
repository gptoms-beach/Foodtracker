async function post(path, body) {
  const res = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Request failed");
  return data;
}

export function parseMeal(text, { eatingOut, restaurant } = {}) {
  return post("/api/parse-meal", { text, eatingOut, restaurant });
}

export function suggestMeals({ remainingCalories, remainingProtein, goalCalories, goalProtein }) {
  return post("/api/suggest-meals", { remainingCalories, remainingProtein, goalCalories, goalProtein });
}

export function scanLabel({ image, mediaType }) {
  return post("/api/scan-label", { image, mediaType });
}

export async function lookupBarcode(code) {
  const res = await fetch(`/api/lookup-barcode/${encodeURIComponent(code)}`);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Lookup failed");
  return data;
}
