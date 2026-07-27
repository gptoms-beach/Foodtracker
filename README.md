# Plate Log

A calorie/protein tracker: quick natural-language meal logging, AI meal
suggestions based on your remaining macros, barcode scanning, and an
"eating out" mode that adjusts estimates for restaurant-style cooking — all
backed by Claude. Installable as a Progressive Web App on your phone.

Originally prototyped as a Claude.ai artifact; this is the real, deployable
version: a Vite + React frontend and a small Express backend that holds the
Anthropic API key server-side (an artifact can call the Anthropic API with an
implicit, sandboxed key — a real browser app can't do that safely, so a
backend proxy is required).

## Features

- **Quick-add**: describe a meal in plain English, Claude estimates calories/protein
- **Eating Out mode**: flag a meal as restaurant food (optionally naming the
  restaurant) and the estimate accounts for typical restaurant prep — more
  oil/butter/sugar/sauce, bigger portions — instead of assuming home cooking
- **Barcode scanner**: live camera barcode scan, looked up against the free
  [Open Food Facts](https://world.openfoodfacts.org/) database; falls back to
  photographing the label (read by Claude vision) when there's no barcode
  match
- **Saved meals** you curate, plus **auto-surfaced quick-access** chips for
  whatever you log often (3+ times), without having to save it yourself
- **Copy Yesterday**: one tap to repeat the previous day's log
- **Weekly rolling average** alongside today's numbers, so one big dinner
  doesn't make the day look like a miss
- **Meal-time grouping**: entries are auto-tagged breakfast/lunch/dinner/snack
  by time of day (tap the tag on an entry to correct it) and the log is
  grouped accordingly
- **Undo toast** on delete instead of a confirm dialog
- Installable to your phone's home screen as a full-screen PWA

## Project layout

```
client/   Vite + React frontend (UI, localStorage persistence, PWA manifest)
server/   Express API — proxies AI calls to Anthropic, proxies barcode
          lookups to Open Food Facts
```

## Setup

```bash
npm install                       # installs both workspaces
cp server/.env.example server/.env
# edit server/.env and set ANTHROPIC_API_KEY=sk-ant-...
```

## Development

```bash
npm run dev
```

Runs the Express server on `http://localhost:3001` and the Vite dev server on
`http://localhost:5173` (which proxies `/api/*` to the server). Open the
Vite URL in your browser.

Note: live barcode scanning uses `getUserMedia`, which requires a secure
context — it works on `localhost` during dev, but on a phone on your LAN
you'll need HTTPS (or just test that flow against the deployed URL below).

## Production build

```bash
npm run build      # builds client/dist
NODE_ENV=production node server/index.js
```

The server serves the built client from `client/dist` and answers `/api/*`
on the same origin/port (default 3001).

## Deploying (so it can live on your phone)

A PWA needs a real HTTPS URL to be installable — `localhost` won't do it.
This repo includes a `render.yaml` blueprint for [Render](https://render.com):

1. Push this repo to GitHub (already done if you're reading this from the repo).
2. In the Render dashboard: **New → Blueprint**, connect this GitHub repo.
   Render reads `render.yaml` and provisions a single free web service that
   runs `npm install && npm run build` then `node server/index.js`.
3. Render will prompt for the `ANTHROPIC_API_KEY` env var (marked
   `sync: false` in the blueprint so it's never committed) — paste your key.
4. Once deployed, open the `https://plate-log-*.onrender.com` URL Render
   gives you on your phone.
5. **iOS**: open it in Safari → Share → *Add to Home Screen*.
   **Android**: open it in Chrome → the browser will offer *Install app*
   (or use the ⋮ menu → *Add to Home screen*).

Render's free tier spins the service down after inactivity, so the first
request after a while will be slow (~30-60s cold start) — fine for personal
use, worth knowing about.

## Data storage

Meal entries, goals, favorites, and quick-access frequency counts are stored
in the browser's `localStorage` — no database required. Clearing browser
storage (or switching devices) clears your data; it does not sync.

## Environment variables

| Variable            | Where           | Description                          |
|----------------------|-----------------|---------------------------------------|
| `ANTHROPIC_API_KEY`  | `server/.env`   | Required. Your Anthropic API key.     |
| `PORT`               | `server/.env`   | Optional. Server port (default 3001). |
