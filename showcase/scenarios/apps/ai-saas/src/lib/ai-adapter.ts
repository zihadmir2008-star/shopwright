/**
 * The AI provider adapter — and this is a TEST ADAPTER.
 *
 * No model provider is reachable in this environment, so the application does
 * not pretend to call one. It calls a deterministic local function behind the
 * same interface a real provider would sit behind, and every surface that
 * shows a run states plainly that the output came from the test adapter.
 *
 * The point of the adapter is that everything *around* it is real: metering,
 * quota enforcement, tenant isolation, key lifecycle and the audit trail are
 * all exercised against the database.
 */

export const AI_ADAPTER_MODE = 'test' as const;

export const AI_ADAPTER_LABEL =
  'Test adapter — no model provider is configured in this environment.';

export type Completion = {
  output: string;
  inputTokens: number;
  outputTokens: number;
  costMicros: number;
  latencyMs: number;
};

/** Price per 1,000 tokens, in micro-cents. */
const MODEL_RATES: Record<string, { inPer1k: number; outPer1k: number }> = {
  'cassini-core': { inPer1k: 3000, outPer1k: 12000 },
  'cassini-fast': { inPer1k: 800, outPer1k: 3200 },
  'cassini-long': { inPer1k: 6000, outPer1k: 24000 },
};

export const MODELS = Object.keys(MODEL_RATES);

function estimateTokens(text: string): number {
  return Math.max(1, Math.round(text.trim().split(/\s+/).length * 1.3));
}

/**
 * The same estimate the adapter uses for the prompt, exposed so the quota can
 * be checked before the adapter is ever called.
 */
export function estimateInputTokens(prompt: string): number {
  return estimateTokens(prompt);
}

/**
 * A deterministic extractive summary. Not a language model — a reproducible
 * transformation of the prompt that gives the run inspector something real to
 * display and gives the metering something real to count.
 */
function summarise(prompt: string): string {
  const sentences = prompt
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);

  const longest = [...sentences]
    .sort((a, b) => b.length - a.length)
    .slice(0, 3)
    .map((sentence) => `- ${sentence}`)
    .join('\n');

  const keywords = [
    ...new Set(
      prompt
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter((word) => word.length > 6),
    ),
  ].slice(0, 6);

  const head = sentences.slice(0, 2).join(' ') || prompt.trim();

  return [
    'Extractive summary (deterministic test adapter):',
    head,
    longest ? `\n${longest}` : '',
    keywords.length ? `\nKey terms: ${keywords.join(', ')}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

export function complete(model: string, prompt: string): Completion {
  const rate = MODEL_RATES[model] ?? MODEL_RATES['cassini-core'];
  const inputTokens = estimateTokens(prompt);
  const output = summarise(prompt);
  const outputTokens = estimateTokens(output);

  return {
    output,
    inputTokens,
    outputTokens,
    costMicros:
      Math.round((inputTokens / 1000) * rate.inPer1k + (outputTokens / 1000) * rate.outPer1k),
    // Deterministic per prompt, so the run inspector shows a stable number.
    latencyMs: 120 + (inputTokens % 40),
  };
}
