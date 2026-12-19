export type StreamResult = {
  text: string;
  startedAt: number;
  tokens: number;
  firstTokenAt: number | null;
  finishedAt: number;
  notFound: boolean;
  routedModel?: string;
  error?: string;
};

export type StreamHandlers = {
  onDelta: (text: string) => void;
  onRouted?: (routedModel: string) => void;
};

const SYSTEM_PROMPT =
  "You are an expert JavaScript programmer. Solve the task by outputting ONLY the complete contents of solution.mjs — a single ES module file that exports what the tests import. Do not include markdown code fences, file headers, or explanations.";

export function fireworksBaseUrl(): string {
  return (process.env.FIREWORKS_BASE_URL || "https://api.fireworks.ai/inference/v1").replace(
    /\/+$/,
    "",
  );
}

export async function streamSolution(
  model: string,
  task: string,
  testCode: string,
  handlers: StreamHandlers,
): Promise<StreamResult> {
  const startedAt = Date.now();
  const key = process.env.FIREWORKS_API_KEY;
  if (!key) {
    return {
      text: "",
      startedAt,
      tokens: 0,
      firstTokenAt: null,
      finishedAt: Date.now(),
      notFound: false,
      error: "FIREWORKS_API_KEY is not set",
    };
  }

  let res: Response;
  try {
    res = await fetch(`${fireworksBaseUrl()}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model,
        stream: true,
        stream_options: { include_usage: true },
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          {
            role: "user",
            content: `Task:\n${task}\n\nTests (test.mjs) that will run against your solution.mjs:\n${testCode}`,
          },
        ],
      }),
    });
  } catch (err) {
    return {
      text: "",
      startedAt,
      tokens: 0,
      firstTokenAt: null,
      finishedAt: Date.now(),
      notFound: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    const notFound =
      res.status === 404 || /not\s*found|does not exist|unknown model/i.test(body);
    return {
      text: "",
      startedAt,
      tokens: 0,
      firstTokenAt: null,
      finishedAt: Date.now(),
      notFound,
      error: notFound ? `Model not found (${res.status})` : `HTTP ${res.status}: ${body.slice(0, 200)}`,
    };
  }

  let text = "";
  let tokens = 0;
  let chunkTokens = 0;
  let firstTokenAt: number | null = null;
  let routedModel: string | undefined;
  const reportRouted = (candidate: string | null | undefined) => {
    if (routedModel || !candidate) return;
    const value = candidate.trim();
    if (!value || value === model) return;
    routedModel = value;
    handlers.onRouted?.(value);
  };
  for (const [name, value] of res.headers.entries()) {
    if (/routed/i.test(name)) reportRouted(value);
  }
  const decoder = new TextDecoder();
  let buffer = "";

  const reader = res.body!.getReader();
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line.startsWith("data:")) continue;
        const payload = line.slice(5).trim();
        if (!payload || payload === "[DONE]") continue;
        let json: {
          model?: string;
          choices?: { delta?: { content?: string | null } }[];
          usage?: { completion_tokens?: number } | null;
        };
        try {
          json = JSON.parse(payload);
        } catch {
          continue;
        }
        reportRouted(json.model);
        const delta = json.choices?.[0]?.delta?.content;
        if (delta) {
          if (firstTokenAt === null) firstTokenAt = Date.now();
          chunkTokens += 1;
          text += delta;
          handlers.onDelta(delta);
        }
        if (json.usage?.completion_tokens) {
          tokens = json.usage.completion_tokens;
        }
      }
    }
  } catch (err) {
    return {
      text,
      startedAt,
      tokens: tokens || chunkTokens,
      firstTokenAt,
      finishedAt: Date.now(),
      notFound: false,
      error: err instanceof Error ? err.message : String(err),
    };
  } finally {
    reader.releaseLock();
  }

  return {
    text,
    startedAt,
    tokens: tokens || chunkTokens,
    firstTokenAt,
    finishedAt: Date.now(),
    notFound: false,
  };
}
