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

export function parseMeal(text) {
  return post("/api/parse-meal", { text });
}

export function suggestMeals({ remainingCalories, remainingProtein, goalCalories, goalProtein }) {
  return post("/api/suggest-meals", { remainingCalories, remainingProtein, goalCalories, goalProtein });
}

export function scanLabel({ image, mediaType }) {
  return post("/api/scan-label", { image, mediaType });
}
