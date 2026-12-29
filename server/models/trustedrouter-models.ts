// TrustedRouter: open and closed models behind one API key, limited here to Zero Data Retention routes.
// Docs: https://trustedrouter.com/docs

import { createProvider, envApiKeyAuth, type Model, type Provider } from "@earendil-works/pi-ai";
import { openAICompletionsApi } from "@earendil-works/pi-ai/api/openai-completions.lazy";
import { openrouterProvider } from "@earendil-works/pi-ai/providers/openrouter";
import { BRAND, brandCopy } from "../../shared/brand.ts";
import { withOpenRouterZdrModel } from "./openrouter-models.ts";

const BASE_URL = "https://api.trustedrouter.com/v1";
/** Picks among models with a Zero Data Retention route for each request. */
export const TRUSTEDROUTER_ZDR_ID = "trustedrouter/zdr";

type Row = readonly [id: string, input: number, output: number, cacheRead: number, contextWindow: number, maxTokens: number];

/**
 * Models that take tools, have a Zero Data Retention route and fit at least 128K tokens, from
 * https://api.trustedrouter.com/v1/models on 2026-12-29. Prices are US dollars per million tokens.
 */
const ROWS: readonly Row[] = [
  ["anthropic/claude-haiku-5.5", 0.1055, 0.5275, 0.01055, 1000000, 128000],
  ["anthropic/claude-opus-4.8", 5.275, 26.375, 0.5275, 1000000, 128000],
  ["anthropic/claude-opus-5.5", 4.22, 21.1, 0.211, 1000000, 128000],
  ["anthropic/claude-sonnet-4.6", 3.165, 15.825, 0.3165, 1000000, 128000],
  ["anthropic/claude-sonnet-5", 2.11, 10.55, 0.211, 1000000, 128000],
  ["anthropic/claude-sonnet-5.5", 2.11, 10.55, 0.1055, 1000000, 128000],
  ["deepseek/deepseek-r1-0528", 0.5275, 2.26825, 0.36925, 163840, 32768],
  ["deepseek/deepseek-v3.2", 0.2743, 0.4009, 0.13715, 163840, 147456],
  ["deepseek/deepseek-v4-flash", 0.09495, 0.1899, 0.01899, 1048576, 393216],
  ["deepseek/deepseek-v4-flash-0731", 0.0633, 0.1899, 0.015825, 1048576, 384000],
  ["deepseek/deepseek-v4-pro", 0.15825, 0.633, 0.01, 1048576, 393216],
  ["deepseek/deepseek-v4-pro-0813", 1.3926, 4.1778, 0.13926, 1048576, 262144],
  ["deepseek/deepseek-v4.1-flash", 0.01055, 0.2532, 0.01, 1048576, 943718],
  ["deepseek/deepseek-v4.1-flash-1017", 0.05275, 0.2532, 0.01, 1048576, 943718],
  ["elorian/glimpse", 0.633, 3.165, 0.0633, 262144, 256000],
  ["google/gemini-2.5-flash-lite", 0.1055, 0.422, 0.01055, 1048576, 65536],
  ["google/gemma-3-12b-it", 0.05275, 0.15825, 0.05275, 131072, 16384],
  ["google/gemma-3-27b-it", 0.0844, 0.1688, 0.0844, 131072, 117964],
  ["google/gemma-4-26b-a4b-it", 0.0422, 0.15403, 0.011394, 262144, 235929],
  ["google/gemma-4-31b-it", 0.1055, 0.3587, 0.1055, 262144, 16384],
  ["meta-llama/llama-3.3-70b-instruct", 0.211, 0.5275, 0.1055, 131072, 32768],
  ["minimax/minimax-m2.5", 0.311225, 1.266, 0.311225, 196608, 65536],
  ["minimax/minimax-m2.7", 0.3165, 1.266, 0.0633, 196608, 32768],
  ["minimax/minimax-m3", 0.24265, 1.0128, 0.05275, 524288, 524288],
  ["minimax/minimax-m3.1-flash", 0.15825, 0.633, 0.015825, 1048576, 524288],
  ["mistralai/mistral-small-2603", 0.15825, 0.633, 0.15825, 262144, 209715],
  ["mistralai/mistral-small-3.1-24b-instruct", 0.370305, 0.585525, 0.370305, 128000, 102400],
  ["moonshotai/kimi-k2.5", 0.51695, 2.6375, 0.211, 262144, 235929],
  ["moonshotai/kimi-k2.6", 0.60135, 3.587, 0.1477, 262144, 235929],
  ["moonshotai/kimi-k2.7-code", 0.633, 3.165, 0.1266, 262144, 235929],
  ["moonshotai/kimi-k3", 0.20045, 8.70375, 0.19201, 1048576, 943718],
  ["moonshotai/kimi-k3.1-pro", 0.2532, 4.1567, 0.1266, 1048576, 943718],
  ["nvidia/nemotron-3-ultra-550b-a55b", 0.5275, 2.321, 0.1055, 262144, 235929],
  ["nvidia/nemotron-3.5-super-vl", 0.1055, 0.422, 0.0844, 1048576, 943718],
  ["openai/gpt-4.1", 2.11, 8.44, 0.5275, 1047576, 32768],
  ["openai/gpt-4.1-mini", 0.422, 1.688, 0.1055, 1047576, 32768],
  ["openai/gpt-4o", 2.6375, 10.55, 1.31875, 128000, 16384],
  ["openai/gpt-4o-mini", 0.15825, 0.633, 0.079125, 128000, 16384],
  ["openai/gpt-5.1", 1.31875, 10.55, 0.131875, 400000, 128000],
  ["openai/gpt-5.2", 1.84625, 14.77, 0.184625, 400000, 128000],
  ["openai/gpt-5.4-mini", 0.79125, 4.7475, 0.079125, 400000, 128000],
  ["openai/gpt-oss-120b", 0.03165, 0.17935, 0.03165, 131072, 117964],
  ["openai/gpt-oss-20b", 0.01, 0.047475, 0.01, 131072, 117964],
  ["qwen/qwen3-30b-a3b-instruct-2507", 0.09495, 0.3165, 0.09495, 262144, 235929],
  ["qwen/qwen3-coder-30b-a3b-instruct", 0.07385, 0.2954, 0.07385, 262144, 235929],
  ["qwen/qwen3-coder-next", 0.11605, 0.844, 0.052223, 262144, 235929],
  ["qwen/qwen3-next-80b-a3b-instruct", 0.09495, 1.1605, 0.09495, 262144, 16384],
  ["qwen/qwen3-vl-235b-a22b-instruct", 0.211, 0.9284, 0.11605, 262144, 235929],
  ["qwen/qwen3-vl-30b-a3b-instruct", 0.15825, 0.5275, 0.15825, 262144, 16384],
  ["qwen/qwen3-vl-8b-instruct", 0.1899, 0.7174, 0.1899, 262144, 235929],
  ["qwen/qwen3.5-122b-a10b", 0.2321, 2.1944, 0.2321, 262144, 120000],
  ["qwen/qwen3.5-27b", 0.26375, 2.11, 0.26375, 262144, 81920],
  ["qwen/qwen3.5-35b-a3b", 0.1477, 1.055, 0.05275, 262144, 81920],
  ["qwen/qwen3.5-397b-a17b", 0.47475, 3.165, 0.2321, 262144, 235929],
  ["qwen/qwen3.5-9b", 0.0422, 0.068575, 0.0211, 262144, 40960],
  ["qwen/qwen3.6-27b", 0.15825, 1.42425, 0.079125, 262144, 32768],
  ["qwen/qwen3.6-35b-a3b", 0.047475, 0.3165, 0.015825, 262144, 65536],
  ["qwen/qwen3.8-2.4t-a95b", 1.055, 4.22, 1.055, 1000000, 900000],
  ["qwen/qwen4-35b-a3b", 0.03165, 0.1899, 0.01, 1048576, 131072],
  ["thinkingmachines/inkling-2-mini", 0.03587, 0.142425, 0.01, 1048576, 65536],
  ["thinkingmachines/inkling-2-small", 0.3165, 1.055, 0.03165, 1048576, 40960],
  ["x-ai/grok-4.20", 1.31875, 2.6375, 0.211, 2000000, 1800000],
  ["x-ai/grok-4.3", 1.31875, 2.6375, 0.211, 1000000, 900000],
  ["x-ai/grok-4.5", 2.11, 6.33, 0.3165, 500000, 450000],
  ["x-ai/grok-4.6", 2.11, 6.33, 0.5275, 500000, 450000],
  ["x-ai/grok-4.7", 2.11, 6.33, 0.5275, 500000, 450000],
  ["z-ai/glm-4.6", 0.45365, 1.84625, 0.0844, 202752, 131072],
  ["z-ai/glm-4.7", 0.3798, 1.661625, 0.1899, 202752, 131072],
  ["z-ai/glm-4.7-flash", 0.063828, 0.422, 0.063828, 131072, 128000],
  ["z-ai/glm-5.1", 1.24912, 3.944645, 0.62456, 204800, 65535],
  ["z-ai/glm-5.2", 0.593438, 1.5825, 0.110775, 1048576, 131072],
  ["z-ai/glm-5.3", 0.1899, 1.477, 0.18779, 1048576, 131072],
  ["z-ai/glm-5.3-flash", 0.026375, 0.07385, 0.026375, 1048576, 131072],
  ["z-ai/glm-5.4", 0.7385, 2.321, 0.13715, 1048576, 131072],
];

const headers = { "HTTP-Referer": BRAND.websiteUrl, "X-Title": brandCopy("en").name };

function catalog(): Model<"openai-completions">[] {
  // Both services use the same model IDs, so names, image support and thinking levels come from Pi's OpenRouter catalog.
  const known = new Map(openrouterProvider().getModels().map(m => [m.id, m]));
  const models = ROWS.flatMap(([id, input, output, cacheRead, contextWindow, maxTokens]): Model<"openai-completions">[] => {
    const base = known.get(id);
    if (!base) return [];
    return [{
      type: "chat", id, name: base.name, api: "openai-completions", provider: "trustedrouter", baseUrl: BASE_URL, headers,
      reasoning: base.reasoning, thinkingLevelMap: base.thinkingLevelMap, input: base.input, inputLimits: base.inputLimits,
      cost: { input, output, cacheRead, cacheWrite: 0 }, contextWindow, maxTokens,
      compat: {
        ...(base.api === "openai-completions" ? (base as Model<"openai-completions">).compat : {}),
        thinkingFormat: "openrouter",
        sendSessionAffinityHeaders: true,
        sessionAffinityFormat: "openrouter",
        ...(id.startsWith("anthropic/") ? { cacheControlFormat: "anthropic" as const } : {}),
      },
    }];
  });
  models.push({
    type: "chat", id: TRUSTEDROUTER_ZDR_ID, name: "TrustedRouter ZDR", api: "openai-completions", provider: "trustedrouter",
    baseUrl: BASE_URL, headers, reasoning: false, input: ["text"],
    cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }, contextWindow: 1_048_576, maxTokens: 65_536,
  });
  return models.map(withOpenRouterZdrModel);
}

export function buildTrustedRouterProvider(): Provider<"openai-completions"> {
  return createProvider({
    id: "trustedrouter",
    name: "TrustedRouter",
    baseUrl: BASE_URL,
    auth: { apiKey: envApiKeyAuth("TrustedRouter API key", ["TRUSTEDROUTER_API_KEY"]) },
    models: catalog(),
    api: openAICompletionsApi(),
  });
}
