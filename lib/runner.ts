import { spawn } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

export const TEST_TIMEOUT_MS = 10_000;

export type TestResult = {
  passed: boolean;
  ms: number;
  timedOut: boolean;
  output: string;
};

export function stripCodeFences(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed.startsWith("```")) return raw;
  const firstNewline = trimmed.indexOf("\n");
  if (firstNewline === -1) return raw;
  let body = trimmed.slice(firstNewline + 1);
  const lastFence = body.lastIndexOf("```");
  if (lastFence !== -1) {
    body = body.slice(0, lastFence);
  }
  return body.trim();
}

export async function runTests(code: string, testCode: string): Promise<TestResult> {
  const startedAt = Date.now();
  const dir = await mkdtemp(path.join(os.tmpdir(), "overdrive-"));
  try {
    await writeFile(path.join(dir, "solution.mjs"), stripCodeFences(code), "utf8");
    await writeFile(path.join(dir, "test.mjs"), testCode, "utf8");

    return await new Promise<TestResult>((resolve) => {
      const child = spawn(process.execPath, ["--test", "test.mjs"], {
        cwd: dir,
        env: { ...process.env, NODE_NO_WARNINGS: "1" },
        stdio: ["ignore", "pipe", "pipe"],
      });

      let output = "";
      let timedOut = false;
      const append = (chunk: Buffer) => {
        output += chunk.toString("utf8");
        if (output.length > 16_000) output = output.slice(-16_000);
      };
      child.stdout.on("data", append);
      child.stderr.on("data", append);

      const timer = setTimeout(() => {
        timedOut = true;
        child.kill("SIGKILL");
      }, TEST_TIMEOUT_MS);

      child.on("error", (err) => {
        clearTimeout(timer);
        resolve({
          passed: false,
          ms: Date.now() - startedAt,
          timedOut: false,
          output: err.message,
        });
      });

      child.on("close", (exitCode) => {
        clearTimeout(timer);
        resolve({
          passed: !timedOut && exitCode === 0,
          ms: Date.now() - startedAt,
          timedOut,
          output: timedOut ? `Timed out after ${TEST_TIMEOUT_MS / 1000}s` : output,
        });
      });
    });
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}
