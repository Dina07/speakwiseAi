import Anthropic from "@anthropic-ai/sdk";
import type { ChatMessage } from "./prompts.ts";
import { ProviderError } from "./provider-error.ts";
import type { ProviderConfig } from "./provider-config.ts";

/** Models that accept the server-side refusal fallback (`fallbacks: "default"`). */
const FALLBACK_MODELS = new Set(["claude-fable-5-1", "claude-opus-5-5", "claude-opus-5", "claude-sonnet-5-5"]);

/** Where the user configures the key and model, used in error messages. */
export type SettingHints = { key: string; model: string };
const ENV_HINTS: SettingHints = { key: "ANTHROPIC_API_KEY in .env.local", model: "ANTHROPIC_MODEL in .env.local" };

/** jsonSchema: ask for structured JSON output that matches this schema. */
export type CallOptions = { jsonSchema?: Record<string, unknown>; effort?: "low" | "medium" | "high" };

type MessagesClient = Pick<Anthropic["beta"]["messages"], "create">;

/**
 * Converts the app's chat format (system first, OpenAI-style roles) into the
 * Messages API shape: a separate system prompt and a list that starts with a
 * user turn. A leading assistant turn (e.g. the predefined opening line of a
 * roleplay) is moved into the system prompt.
 */
export function toAnthropicRequest(messages: ChatMessage[]): {
  system: string;
  messages: Anthropic.Beta.BetaMessageParam[];
} {
  const systemParts = messages.filter((m) => m.role === "system").map((m) => m.content);
  const turns = messages.filter((m): m is ChatMessage & { role: "user" | "assistant" } => m.role !== "system");
  while (turns.length && turns[0].role === "assistant") {
    systemParts.push(`Earlier in this session you said: "${turns[0].content}"`);
    turns.shift();
  }
  return {
    system: systemParts.join("\n\n"),
    messages: turns.map((m) => ({ role: m.role, content: m.content })),
  };
}

export async function callAnthropic(
  config: ProviderConfig,
  messages: ChatMessage[],
  client: MessagesClient = new Anthropic({ apiKey: config.apiKey, timeout: 60_000 }).beta.messages,
  hints: SettingHints = ENV_HINTS,
  options: CallOptions = {},
): Promise<string> {
  if (!config.apiKey) {
    throw new ProviderError(`No Claude API key is configured. Add ${hints.key}, or switch to Offline practice in Settings.`, 400);
  }
  const { system, messages: turns } = toAnthropicRequest(messages);
  const useFallback = FALLBACK_MODELS.has(config.model);

  let response: Anthropic.Beta.BetaMessage;
  try {
    response = await client.create({
      model: config.model,
      max_tokens: 16000,
      // Short coaching replies: low effort keeps them fast and inexpensive.
      output_config: { effort: options.effort ?? "low", ...(options.jsonSchema ? { format: { type: "json_schema" as const, schema: options.jsonSchema } } : {}) },
      system,
      messages: turns,
      ...(useFallback ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
    });
  } catch (error) {
    throw toProviderError(error, hints);
  }

  if (response.stop_reason === "refusal") {
    throw new ProviderError("Claude declined to answer this request. Try rephrasing it, or switch to Offline practice in Settings.", 502);
  }
  const text = response.content
    .filter((block): block is Anthropic.Beta.BetaTextBlock => block.type === "text")
    .map((block) => block.text)
    .join("")
    .trim();
  if (!text) {
    throw new ProviderError("Claude returned an empty response.", 502);
  }
  return text;
}

function toProviderError(error: unknown, hints: SettingHints): ProviderError {
  if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) {
    return new ProviderError(`Claude rejected the API key. Check ${hints.key}.`, 502);
  }
  if (error instanceof Anthropic.NotFoundError) {
    return new ProviderError(`The Claude model was not found. Check ${hints.model}.`, 502);
  }
  if (error instanceof Anthropic.RateLimitError) {
    return new ProviderError("The Claude rate limit or credit balance was reached. Try again later, or switch to Offline practice in Settings.", 502);
  }
  if (error instanceof Anthropic.BadRequestError) {
    const detail = (error.error as { error?: { message?: unknown } } | undefined)?.error?.message;
    return new ProviderError(
      `Claude rejected the request (HTTP 400)${typeof detail === "string" ? `: ${detail}` : ". Check ANTHROPIC_MODEL and your account's credit balance."}`,
      502,
    );
  }
  if (error instanceof Anthropic.APIConnectionError) {
    return new ProviderError("Claude could not be reached. Check your internet connection, or switch to Offline practice in Settings.", 502);
  }
  if (error instanceof Anthropic.APIError) {
    return new ProviderError(`Claude returned an error (HTTP ${error.status ?? "unknown"}). You can switch to Offline practice in Settings.`, 502);
  }
  return new ProviderError("Unexpected error while contacting Claude.", 502);
}
