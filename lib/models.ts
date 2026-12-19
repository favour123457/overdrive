export const DEFAULT_MODELS = [
  "deepseek-v4p1-flash-1214-ultrafast",
  "kimi-k3p1-pro-ultrafast",
  "glm-fast-latest",
  "kimi-fast-latest",
  "deepseek-flash-latest",
  "glm-latest",
  "minimax-latest",
  "muse-spark-open",
];

export function getCandidateModels(): string[] {
  const raw = process.env.CANDIDATE_MODELS;
  if (!raw || !raw.trim()) return DEFAULT_MODELS;
  const models = raw
    .split(",")
    .map((m) => m.trim())
    .filter(Boolean);
  return models.length ? models : DEFAULT_MODELS;
}
