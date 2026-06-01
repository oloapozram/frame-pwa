export const MODEL = process.env.ANTHROPIC_MODEL ?? "claude-sonnet-4-6";
export const MODEL_FALLBACK = "claude-opus-4-7"; // not auto; manual override only
export const MAX_TOKENS = 4096;

export const PRICING = {
  // USD per million tokens (update if Anthropic changes)
  "claude-sonnet-4-6": { input: 3.0, output: 15.0 },
  "claude-opus-4-7": { input: 15.0, output: 75.0 },
  "claude-haiku-4-5": { input: 0.8, output: 4.0 },
} as const;

export function estimateCost(
  model: string,
  inputTokens: number,
  outputTokens: number
): number {
  const p =
    PRICING[model as keyof typeof PRICING] ?? PRICING["claude-sonnet-4-6"];
  return (inputTokens * p.input + outputTokens * p.output) / 1_000_000;
}
