import { getCandidateModels } from "@/lib/models";
import { streamSolution } from "@/lib/fireworks";
import { runTests } from "@/lib/runner";

type RaceRequest = {
  task?: string;
  test?: string;
  n?: number;
};

export async function POST(req: Request) {
  let body: RaceRequest;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const task = (body.task ?? "").trim();
  const testCode = (body.test ?? "").trim();
  if (!task || !testCode) {
    return Response.json({ error: "task and test are required" }, { status: 400 });
  }

  const allModels = getCandidateModels();
  const requested = Number.isFinite(body.n) ? Math.floor(body.n as number) : allModels.length;
  const models = allModels.slice(0, Math.max(1, Math.min(allModels.length, requested)));
  const encoder = new TextEncoder();
  const raceStartedAt = Date.now();
  let winner: string | null = null;

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: Record<string, unknown>) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
      };

      try {
        send({ type: "start", models });
        await Promise.all(
          models.map(async (model) => {
            send({ type: "status", model, status: "streaming" });
            const result = await streamSolution(model, task, testCode, {
              onDelta: (text) => send({ type: "delta", model, text }),
            });
            if (result.error) {
              send({
                type: "error",
                model,
                message: result.error,
                notFound: result.notFound,
              });
              return;
            }
            const wallMs = result.finishedAt - result.startedAt;
            const genMs = result.finishedAt - (result.firstTokenAt ?? result.finishedAt);
            const tps =
              result.firstTokenAt && genMs > 0 ? (result.tokens / genMs) * 1000 : 0;
            send({
              type: "done",
              model,
              tokens: result.tokens,
              genMs,
              wallMs,
              tps,
            });

            send({ type: "status", model, status: "testing" });
            const test = await runTests(result.text, testCode);
            send({
              type: "result",
              model,
              passed: test.passed,
              testMs: test.ms,
              timedOut: test.timedOut,
              output: test.passed ? "" : test.output.slice(-800),
            });

            if (test.passed && winner === null) {
              winner = model;
              send({
                type: "winner",
                model,
                timeToPassMs: Date.now() - raceStartedAt,
              });
            }
          }),
        );
        send({ type: "end", totalMs: Date.now() - raceStartedAt });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
