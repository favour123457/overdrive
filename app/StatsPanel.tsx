"use client";

type StatCard = {
  model: string;
  status: string;
  tokens?: number;
  genMs?: number;
  wallMs?: number;
  tps?: number;
  testMs?: number;
};

type Props = {
  order: string[];
  cards: Record<string, StatCard>;
  winner: { model: string; timeToPassMs: number } | null;
  raceTotalMs: number | null;
  running: boolean;
};

function fmtMs(ms: number): string {
  if (ms < 1000) return `${Math.round(ms)}ms`;
  return `${(ms / 1000).toFixed(2)}s`;
}

function fmtTps(tps: number): string {
  return tps >= 100 ? tps.toFixed(0) : tps.toFixed(1);
}

export default function StatsPanel({
  order,
  cards,
  winner,
  raceTotalMs,
  running,
}: Props) {
  if (order.length === 0) return null;

  const list = order.map((model) => cards[model]).filter(Boolean);
  const tested = list.filter((c) => c.status === "pass" || c.status === "fail");
  const passed = list.filter((c) => c.status === "pass").length;
  const skipped = list.filter((c) => c.status === "notfound").length;
  const passRate = tested.length > 0 ? (passed / tested.length) * 100 : null;

  const sequentialMs = list.reduce(
    (sum, c) => sum + (c.wallMs ?? 0) + (c.testMs ?? 0),
    0,
  );
  const parallelMs = winner ? winner.timeToPassMs : raceTotalMs;
  const speedup =
    sequentialMs > 0 && parallelMs && parallelMs > 0
      ? sequentialMs / parallelMs
      : null;

  const maxTps = Math.max(1, ...list.map((c) => c.tps ?? 0));

  return (
    <section className="panel stats-panel">
      <h2 className="panel-title">Race telemetry</h2>
      <div className="stat-tiles">
        <div className="stat-tile">
          <div className="stat-label">Time to first pass</div>
          <div className="stat-value accent">
            {winner ? fmtMs(winner.timeToPassMs) : running ? "…" : "—"}
          </div>
          <div className="stat-sub">
            {winner
              ? winner.model
              : running
                ? "waiting for a passing solution"
                : "no passing solution yet"}
          </div>
        </div>
        <div className="stat-tile">
          <div className="stat-label">Pass rate</div>
          <div className="stat-value">
            {passRate === null ? "—" : `${passRate.toFixed(0)}%`}
          </div>
          <div className="stat-sub">
            {passed}/{tested.length} tested
            {skipped > 0 ? ` · ${skipped} skipped` : ""}
          </div>
        </div>
        <div className="stat-tile">
          <div className="stat-label">Parallel vs sequential</div>
          <div className="stat-value">
            {speedup ? `${speedup.toFixed(1)}×` : "—"}
          </div>
          <div className="stat-sub">
            {sequentialMs > 0 && parallelMs
              ? `sequential ${fmtMs(sequentialMs)} → parallel ${fmtMs(parallelMs)}`
              : "comparing once attempts finish"}
          </div>
        </div>
      </div>

      <div className="tps-table-wrap">
        <table className="tps-table">
          <thead>
            <tr>
              <th>Model</th>
              <th>Tokens/s</th>
              <th>Tokens</th>
              <th>Gen time</th>
              <th>Tests</th>
            </tr>
          </thead>
          <tbody>
            {list.map((c) => (
              <tr key={c.model}>
                <td className="tps-model">{c.model}</td>
                <td>
                  <div className="tps-cell">
                    <div className="tps-bar-track">
                      <div
                        className="tps-bar"
                        style={{
                          width: `${Math.max(2, ((c.tps ?? 0) / maxTps) * 100)}%`,
                        }}
                      />
                    </div>
                    <span className="tps-num">
                      {c.tps ? fmtTps(c.tps) : "—"}
                    </span>
                  </div>
                </td>
                <td>{c.tokens ?? "—"}</td>
                <td>{c.genMs !== undefined ? fmtMs(c.genMs) : "—"}</td>
                <td>
                  {c.testMs !== undefined ? (
                    <span className={c.status === "pass" ? "txt-pass" : "txt-fail"}>
                      {c.status === "pass" ? "pass" : "fail"} · {fmtMs(c.testMs)}
                    </span>
                  ) : (
                    <span className="txt-muted">{c.status}</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
