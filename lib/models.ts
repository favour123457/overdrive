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

export const AUTO_MODEL = "auto";
export const AUTO_LABEL = "Nexus Auto";

export function modelLabel(model: string): string {
  return model === AUTO_MODEL ? AUTO_LABEL : model;
}

export function getCandidateModels(): string[] {
  const raw = process.env.CANDIDATE_MODELS;
  if (!raw || !raw.trim()) return DEFAULT_MODELS;
  const models = raw
    .split(",")
    .map((m) => m.trim())
    .filter(Boolean);
  return models.length ? models : DEFAULT_MODELS;
}

export function getBaseModels(): string[] {
  return getCandidateModels().filter((m) => m !== AUTO_MODEL);
}

export function getRaceModels(n?: number): string[] {
  const base = getBaseModels();
  const requested = n !== undefined && Number.isFinite(n) ? Math.floor(n) : base.length;
  const count = Math.max(1, Math.min(base.length, requested));
  return [...base.slice(0, count), AUTO_MODEL];
}
