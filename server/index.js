import "dotenv/config";
import express from "express";
import cors from "cors";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Anthropic from "@anthropic-ai/sdk";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 3001;
const MODEL = "claude-sonnet-5";

if (!process.env.ANTHROPIC_API_KEY) {
  console.warn("Warning: ANTHROPIC_API_KEY is not set. AI endpoints will fail until it is configured in server/.env");
}

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

const app = express();
app.use(cors());
app.use(express.json({ limit: "12mb" }));

function extractJson(message) {
  const text = (message.content || [])
    .filter((b) => b.type === "text")
    .map((b) => b.text)
    .join("\n");
  const cleaned = text.replace(/```json|```/g, "").trim();
  return JSON.parse(cleaned);
}

app.post("/api/parse-meal", async (req, res) => {
  const { text } = req.body || {};
  if (!text || typeof text !== "string") {
    return res.status(400).json({ error: "Missing 'text' in request body" });
  }
  try {
    const message = await anthropic.messages.create({
      model: MODEL,
      max_tokens: 1000,
      messages: [
        {
          role: "user",
          content:
            `Estimate nutrition for this meal description: "${text}". ` +
            `Respond with ONLY raw JSON, no markdown, no preamble, in this exact shape: ` +
            `{"name": "short meal name", "calories": number, "protein": number}. ` +
            `Use reasonable typical portion sizes if unspecified. Numbers only, no units.`,
        },
      ],
    });
    const result = extractJson(message);
    if (typeof result.calories !== "number" || typeof result.protein !== "number") {
      throw new Error("Unexpected response shape");
    }
    res.json(result);
  } catch (err) {
    console.error("parse-meal failed:", err.message);
    res.status(502).json({ error: "Couldn't estimate that meal" });
  }
});

app.post("/api/suggest-meals", async (req, res) => {
  const { remainingCalories, remainingProtein, goalCalories, goalProtein } = req.body || {};
  if (
    typeof remainingCalories !== "number" ||
    typeof remainingProtein !== "number" ||
    typeof goalCalories !== "number" ||
    typeof goalProtein !== "number"
  ) {
    return res.status(400).json({ error: "Missing numeric fields in request body" });
  }
  try {
    const message = await anthropic.messages.create({
      model: MODEL,
      max_tokens: 1000,
      messages: [
        {
          role: "user",
          content:
            `I have ${Math.max(remainingCalories, 0)} calories and ${Math.max(remainingProtein, 0)}g protein remaining today out of daily goals of ${goalCalories} cal / ${goalProtein}g protein. ` +
            `Suggest 3 distinct meal ideas that fit well within these remaining amounts, favoring higher protein density. ` +
            `Respond with ONLY raw JSON, no markdown, in this exact shape: ` +
            `[{"name": "meal name", "calories": number, "protein": number, "note": "one short sentence, under 12 words"}]`,
        },
      ],
    });
    const result = extractJson(message);
    if (!Array.isArray(result)) throw new Error("Unexpected response shape");
    res.json(result);
  } catch (err) {
    console.error("suggest-meals failed:", err.message);
    res.status(502).json({ error: "Couldn't generate ideas right now" });
  }
});

app.post("/api/scan-label", async (req, res) => {
  const { image, mediaType } = req.body || {};
  if (!image || typeof image !== "string") {
    return res.status(400).json({ error: "Missing 'image' (base64) in request body" });
  }
  try {
    const message = await anthropic.messages.create({
      model: MODEL,
      max_tokens: 1000,
      messages: [
        {
          role: "user",
          content: [
            { type: "image", source: { type: "base64", media_type: mediaType || "image/jpeg", data: image } },
            {
              type: "text",
              text:
                `This photo shows a food product's barcode and/or nutrition facts label. ` +
                `Identify the product name and, using the nutrition facts panel if visible (or your knowledge of the product if only a barcode/brand is visible), ` +
                `estimate calories and protein for a single typical serving. ` +
                `Respond with ONLY raw JSON, no markdown, no preamble, in this exact shape: ` +
                `{"name": "product name (include serving size if known, e.g. 'Greek Yogurt, 1 cup')", "calories": number, "protein": number}. ` +
                `If you cannot read the image clearly, still make your best estimate.`,
            },
          ],
        },
      ],
    });
    const result = extractJson(message);
    if (typeof result.calories !== "number" || typeof result.protein !== "number") {
      throw new Error("Unexpected response shape");
    }
    res.json(result);
  } catch (err) {
    console.error("scan-label failed:", err.message);
    res.status(502).json({ error: "Couldn't read that photo" });
  }
});

if (process.env.NODE_ENV === "production") {
  const clientDist = path.join(__dirname, "..", "client", "dist");
  app.use(express.static(clientDist));
  app.get("*", (req, res) => {
    res.sendFile(path.join(clientDist, "index.html"));
  });
}

app.listen(PORT, () => {
  console.log(`Plate Log server listening on http://localhost:${PORT}`);
});
