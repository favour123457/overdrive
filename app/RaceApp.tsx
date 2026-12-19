"use client";

import { useState } from "react";
import StatsPanel from "./StatsPanel";
import { PRESETS } from "@/lib/presets";
import { modelLabel } from "@/lib/models";

type CardStatus =
  | "streaming"
  | "done"
  | "error"
  | "notfound"
  | "testing"
  | "pass"
  | "fail";

type CardState = {
  model: string;
  status: CardStatus;
  text: string;
  tokens?: number;
  ttftMs?: number | null;
  wallMs?: number;
  decodeMs?: number;
  decodeTps?: number;
  testMs?: number;
  timedOut?: boolean;
  output?: string;
  error?: string;
  routedModel?: string;
  winner?: boolean;
};

type RaceEvent =
  | { type: "start"; models: string[] }
  | { type: "status"; model: string; status: CardStatus }
  | { type: "delta"; model: string; text: string }
  | {
      type: "done";
      model: string;
      tokens: number;
      ttftMs: number | null;
      wallMs: number;
      decodeMs: number;
      decodeTps: number;
    }
  | { type: "error"; model: string; message: string; notFound?: boolean }
  | { type: "routed"; model: string; routedModel: string }
  | {
      type: "result";
      model: string;
      passed: boolean;
      testMs: number;
      timedOut: boolean;
      output: string;
    }
  | { type: "winner"; model: string; timeToPassMs: number }
  | { type: "end"; totalMs: number };

export default function RaceApp({ availableModels }: { availableModels: string[] }) {
  const [task, setTask] = useState("");
  const [testCode, setTestCode] = useState("");
  const [candidateCount, setCandidateCount] = useState(availableModels.length);
  const [order, setOrder] = useState<string[]>([]);
  const [cards, setCards] = useState<Record<string, CardState>>({});
  const [running, setRunning] = useState(false);
  const [raceError, setRaceError] = useState<string | null>(null);
  const [winner, setWinner] = useState<{ model: string; timeToPassMs: number } | null>(
    null,
  );
  const [raceTotalMs, setRaceTotalMs] = useState<number | null>(null);

  function applyEvent(evt: RaceEvent) {
    if (evt.type === "start") {
      setOrder(evt.models);
      setCards(
        Object.fromEntries(
          evt.models.map((model) => [
            model,
            { model, status: "streaming", text: "" } satisfies CardState,
          ]),
        ),
      );
      return;
    }
    if (evt.type === "end") {
      setRaceTotalMs(evt.totalMs);
      return;
    }
    if (evt.type === "winner") {
      setWinner({ model: evt.model, timeToPassMs: evt.timeToPassMs });
      setCards((prev) => {
        const cur = prev[evt.model];
        if (!cur) return prev;
        return { ...prev, [evt.model]: { ...cur, winner: true } };
      });
      return;
    }
    setCards((prev) => {
      const cur = prev[evt.model];
      if (!cur) return prev;
      const next = { ...cur };
      switch (evt.type) {
        case "status":
          next.status = evt.status;
          break;
        case "delta":
          next.text += evt.text;
          break;
        case "done":
          next.status = "done";
          next.tokens = evt.tokens;
          next.ttftMs = evt.ttftMs;
          next.wallMs = evt.wallMs;
          next.decodeMs = evt.decodeMs;
          next.decodeTps = evt.decodeTps;
          break;
        case "error":
          next.status = evt.notFound ? "notfound" : "error";
          next.error = evt.message;
          break;
        case "routed":
          next.routedModel = evt.routedModel;
          break;
        case "result":
          next.status = evt.passed ? "pass" : "fail";
          next.testMs = evt.testMs;
          next.timedOut = evt.timedOut;
          next.output = evt.output;
          break;
      }
      return { ...prev, [evt.model]: next };
    });
  }

  async function runRace() {
    if (!task.trim() || !testCode.trim() || running) return;
    setRunning(true);
    setRaceError(null);
    setOrder([]);
    setCards({});
    setWinner(null);
    setRaceTotalMs(null);
    try {
      const res = await fetch("/api/race", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ task, test: testCode, n: candidateCount }),
      });
      if (!res.ok || !res.body) {
        const msg = await res.text().catch(() => "");
        throw new Error(msg || `Request failed (${res.status})`);
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split("\n\n");
        buffer = parts.pop() ?? "";
        for (const part of parts) {
          for (const line of part.split("\n")) {
            if (!line.startsWith("data:")) continue;
            const payload = line.slice(5).trim();
            if (!payload) continue;
            applyEvent(JSON.parse(payload) as RaceEvent);
          }
        }
      }
    } catch (err) {
      setRaceError(err instanceof Error ? err.message : String(err));
    } finally {
      setRunning(false);
    }
  }

  return (
    <main>
      <div className="masthead">
        <div className="logo">
          OVER<span>DRIVE</span>
        </div>
        <div className="tagline">best-of-N code solver · races fast open models</div>
      </div>

      <div className="layout">
        <section className="panel">
          <h2 className="panel-title">Race setup</h2>
          <div className="presets">
            <span className="presets-label">Presets</span>
            {PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className="preset-btn"
                disabled={running}
                onClick={() => {
                  setTask(preset.task);
                  setTestCode(preset.test);
                  setOrder([]);
                  setCards({});
                  setWinner(null);
                  setRaceTotalMs(null);
                  setRaceError(null);
                }}
              >
                {preset.name}
              </button>
            ))}
          </div>
          <div className="field">
            <label htmlFor="task">Coding task</label>
            <textarea
              id="task"
              rows={7}
              value={task}
              onChange={(e) => setTask(e.target.value)}
              placeholder="Describe what solution.mjs should do…"
            />
          </div>
          <div className="field">
            <label htmlFor="test">Test file (node:test)</label>
            <textarea
              id="test"
              className="code"
              rows={12}
              value={testCode}
              onChange={(e) => setTestCode(e.target.value)}
              placeholder={"import test from 'node:test';\nimport assert from 'node:assert/strict';\nimport { fn } from './solution.mjs';"}
            />
          </div>
          <div className="controls">
            <select
              aria-label="Number of candidates"
              value={candidateCount}
              onChange={(e) => setCandidateCount(Number(e.target.value))}
              disabled={running}
            >
              {Array.from({ length: availableModels.length }, (_, i) => i + 1).map(
                (n) => (
                  <option key={n} value={n}>
                    {n} of {availableModels.length} models + Nexus Auto
                  </option>
                ),
              )}
            </select>
            <button className="run-btn" onClick={runRace} disabled={running}>
              {running ? "Racing…" : "Run race"}
            </button>
          </div>
          <div className="hint">
            Each model returns a complete <code>solution.mjs</code>. Your test file runs
            against it with <code>node --test</code> in a temp directory (10s timeout).
            Nexus Auto always races as an extra candidate.
          </div>
          {raceError && <div className="error-banner">{raceError}</div>}
        </section>

        <div className="right-col">
          <StatsPanel
            order={order}
            cards={cards}
            winner={winner}
            raceTotalMs={raceTotalMs}
            running={running}
          />
        <section className="cards">
          {order.length === 0 && (
            <div className="empty-state">Enter a task and tests, then run the race.</div>
          )}
          {order.map((model) => {
            const card = cards[model];
            if (!card) return null;
            const resolved = ["pass", "fail", "error", "notfound"].includes(card.status);
            const beaten = winner !== null && !card.winner && !resolved;
            const displayStatus = beaten ? "beaten" : card.status;
            return (
              <article
                key={model}
                className={`card ${card.status === "pass" ? "passed" : ""} ${
                  card.status === "fail" || card.status === "error" ? "failed" : ""
                } ${card.winner ? "winner" : ""} ${
                  winner !== null && !card.winner ? "superseded" : ""
                }`}
              >
                <header className="card-head">
                  <div className="model-id">
                    <span className="model-name">{modelLabel(model)}</span>
                    {card.routedModel && (
                      <span className="routed">routed to: {card.routedModel}</span>
                    )}
                  </div>
                  <div className="badges">
                    {card.winner && <span className="badge winner">Winner</span>}
                    {card.testMs !== undefined && (
                      <span className="badge muted">
                        tests {card.timedOut ? "timeout" : `${card.testMs}ms`}
                      </span>
                    )}
                    <span className={`badge ${displayStatus}`}>{displayStatus}</span>
                  </div>
                </header>
                {card.error ? (
                  <div className="card-error">{card.error}</div>
                ) : (
                  <div className="card-body">{card.text}</div>
                )}
                {card.status === "fail" && card.output && (
                  <pre className="card-test-output">{card.output}</pre>
                )}
              </article>
            );
          })}
        </section>
        </div>
      </div>
    </main>
  );
}
