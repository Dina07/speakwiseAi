import { readAppEnvFiles } from "./env-files.ts";

export type ProviderKind = "openai" | "anthropic";

export type ProviderConfig = {
  kind: ProviderKind;
  baseUrl: string;
  model: string;
  apiKey: string;
};

const DEFAULT_OPENAI_BASE_URL = "https://api.openai.com/v1";
const DEFAULT_OPENAI_MODEL = "gpt-4o-mini";
const DEFAULT_ANTHROPIC_BASE_URL = "https://api.anthropic.com";
export const DEFAULT_ANTHROPIC_MODEL = "claude-opus-5-5";

/**
 * Provider settings: app env files win (so a blank value in .env.local really
 * clears a key), otherwise fall back to the process environment.
 *
 * AI_PROVIDER selects the provider: "anthropic" (Claude) or "openai"
 * (any OpenAI-compatible endpoint, including Azure OpenAI and Ollama). When it
 * is blank, Claude is used if ANTHROPIC_API_KEY is set; otherwise the
 * OpenAI-compatible settings are used.
 *
 * The returned key must never be sent to the browser or logged.
 */
export function getProviderConfig(cwd?: string): ProviderConfig {
  const files = readAppEnvFiles(cwd);
  const pick = (name: string) => (name in files ? files[name] : process.env[name] ?? "").trim();

  const requested = pick("AI_PROVIDER").toLowerCase();
  const kind: ProviderKind =
    requested === "anthropic" || requested === "claude"
      ? "anthropic"
      : requested === "openai"
        ? "openai"
        : pick("ANTHROPIC_API_KEY")
          ? "anthropic"
          : "openai";

  if (kind === "anthropic") {
    return {
      kind,
      baseUrl: DEFAULT_ANTHROPIC_BASE_URL,
      model: pick("ANTHROPIC_MODEL") || DEFAULT_ANTHROPIC_MODEL,
      apiKey: pick("ANTHROPIC_API_KEY"),
    };
  }
  return {
    kind,
    baseUrl: (pick("OPENAI_BASE_URL") || DEFAULT_OPENAI_BASE_URL).replace(/\/+$/, ""),
    model: pick("OPENAI_MODEL") || DEFAULT_OPENAI_MODEL,
    apiKey: pick("OPENAI_API_KEY"),
  };
}

export function isLocalEndpoint(baseUrl: string): boolean {
  try {
    const host = new URL(baseUrl).hostname;
    return host === "localhost" || host === "127.0.0.1" || host === "::1" || host === "[::1]";
  } catch {
    return false;
  }
}

/** Public, secret-free description of the provider for the UI. */
export function describeProvider(config: ProviderConfig) {
  return {
    provider: config.kind === "anthropic" ? "Claude (Anthropic)" : "OpenAI-compatible",
    hasKey: config.apiKey.length > 0,
    local: config.kind === "openai" && isLocalEndpoint(config.baseUrl),
    model: config.model,
    host: (() => {
      try {
        return new URL(config.baseUrl).host;
      } catch {
        return "invalid URL";
      }
    })(),
  };
}
