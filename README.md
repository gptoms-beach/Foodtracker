# Plate Log

A calorie/protein tracker: quick natural-language meal logging, AI meal
suggestions based on your remaining macros, and label/barcode photo scanning —
all backed by Claude.

Originally prototyped as a Claude.ai artifact; this is the real, deployable
version: a Vite + React frontend and a small Express backend that holds the
Anthropic API key server-side (an artifact can call the Anthropic API with an
implicit, sandboxed key — a real browser app can't do that safely, so a
backend proxy is required).

## Project layout

```
client/   Vite + React frontend (UI, localStorage persistence)
server/   Express API that proxies the 3 AI calls to Anthropic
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

## Production build

```bash
npm run build      # builds client/dist
NODE_ENV=production node server/index.js
```

The server serves the built client from `client/dist` and answers `/api/*`
on the same origin/port (default 3001).

## Data storage

Meal entries, goals, and favorites are stored in the browser's
`localStorage` — no database required. Clearing browser storage clears your
data.

## Environment variables

| Variable            | Where           | Description                          |
|----------------------|-----------------|---------------------------------------|
| `ANTHROPIC_API_KEY`  | `server/.env`   | Required. Your Anthropic API key.     |
| `PORT`               | `server/.env`   | Optional. Server port (default 3001). |
