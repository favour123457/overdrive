# Overdrive

A best-of-N code solver that races fast open models through the Fireworks OpenAI-compatible API. You enter a coding task and a `node:test` test file; Overdrive sends the task to N candidate models in parallel, streams each answer into its own card, tests every finished candidate in an isolated temp directory, and highlights the first one that passes.

![Overdrive racing the CSV preset](docs/screenshot.png)

## Quick start

```bash
npm install
cp .env.example .env   # then add your FIREWORKS_API_KEY
npm run dev
```

Open http://localhost:3000.

## Environment variables

| Variable | Required | Description |
| --- | --- | --- |
| `FIREWORKS_API_KEY` | yes | Fireworks API key. Read server-side only; never hard-coded or sent to the browser. |
| `CANDIDATE_MODELS` | no | Comma-separated model list. Defaults to `deepseek-v4p1-flash-1214-ultrafast, kimi-k3p1-pro-ultrafast, glm-fast-latest, kimi-fast-latest, deepseek-flash-latest, glm-latest, minimax-latest, muse-spark-open`. |
| `FIREWORKS_BASE_URL` | no | Override the API base URL. Defaults to `https://api.fireworks.ai/inference/v1`. |

`.gitignore` excludes `.env*` (with an exception for `.env.example`).

## How it works

1. **Race** — `POST /api/race` calls each of the first N candidate models in parallel at `{FIREWORKS_BASE_URL}/chat/completions` with `stream: true`. The response is a single multiplexed SSE stream that the page reads with `fetch` streaming.
2. **Stream** — Each token chunk is emitted as a `delta` event tagged with the model name and rendered live in that model's card. Models that return 404 / "not found" are marked `notfound` and skipped without stopping the race.
3. **Test** — When a model finishes, its output is stripped of markdown fences, written as `solution.mjs` alongside your test file as `test.mjs` in a fresh temp directory, and run with `node --test test.mjs` in a child process with a 10-second timeout (`SIGKILL` on timeout). The card flips to `pass` or `fail`; failing cards show the tail of the test output.
4. **Winner** — The first candidate whose tests pass is highlighted as the winner. Other cards are dimmed; still-running ones show `beaten` instead of pending. Testing continues so pass-rate stats cover every candidate.

The solution convention: models are asked to output a complete ES module (`solution.mjs`), and test files import from `./solution.mjs`.

## Stats panel

- **Time to first pass** — wall time from race start to the winner's passing test result.
- **Tokens/s per model** — completion tokens divided by generation time (first token to finish), shown as a table with bars, plus token count and generation/test durations. Token counts use the API's `usage.completion_tokens` when present, otherwise one token per streamed chunk.
- **Pass rate** — passed / tested candidates, with skipped (not found) models called out separately.
- **Parallel vs sequential** — compares the time to the winner against the sum of every candidate's generation + test time (i.e. running the same attempts one after another), shown as a speedup multiple.

## Presets

The setup panel has three one-click demo tasks with their `node:test` files:

- **CSV line parser** — quoted commas and escaped quotes.
- **LRU cache** — `LRUCache` class with eviction and recency updates.
- **Date-range overlap** — inclusive `YYYY-MM-DD` range intersection.

## Project layout

```
app/
  page.tsx            server component: loads candidate models, renders the app
  RaceApp.tsx         client UI: form, streaming card state, SSE reader
  StatsPanel.tsx      telemetry tiles and per-model tok/s table
  api/race/route.ts   POST handler: parallel model calls, tests, winner selection
  globals.css         styling
lib/
  fireworks.ts        Fireworks streaming client (SSE parsing, usage, errors)
  runner.ts           temp-dir node:test runner with 10s timeout
  models.ts           CANDIDATE_MODELS parsing and defaults
  presets.ts          demo tasks and test files
```

## Scripts

```bash
npm run dev      # dev server
npm run build    # production build
npm run start    # serve production build
```
