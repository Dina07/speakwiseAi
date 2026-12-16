import { callAnthropic, type CallOptions } from "./anthropic.ts";
import type { ChatMessage } from "./prompts.ts";
import { isLocalEndpoint, type ProviderConfig } from "./provider-config.ts";
import { ProviderError } from "./provider-error.ts";

export { ProviderError };
export { buildMessages, type ChatMessage } from "./prompts.ts";

/** Sends the conversation to whichever provider is configured. */
export function callAi(config: ProviderConfig, messages: ChatMessage[], options: CallOptions = {}): Promise<string> {
  // OpenAI-compatible endpoints vary in structured-output support, so they get the
  // JSON instructions in the prompt only (and the reply is parsed leniently).
  return config.kind === "anthropic" ? callAnthropic(config, messages, undefined, undefined, options) : callProvider(config, messages);
}


export async function callProvider(
  config: ProviderConfig,
  messages: ChatMessage[],
  fetchImpl: typeof fetch = fetch,
): Promise<string> {
  if (!config.apiKey && !isLocalEndpoint(config.baseUrl)) {
    throw new ProviderError(
      "No API key is configured for the external AI provider. Add OPENAI_API_KEY to .env.local, or switch to Offline practice in Settings.",
      400,
    );
  }
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (config.apiKey) headers.Authorization = `Bearer ${config.apiKey}`;

  let response: Response;
  try {
    response = await fetchImpl(`${config.baseUrl}/chat/completions`, {
      method: "POST",
      headers,
      body: JSON.stringify({ model: config.model, messages, temperature: 0.6, max_tokens: 700 }),
      signal: AbortSignal.timeout(60_000),
    });
  } catch (error) {
    const reason = error instanceof Error && error.name === "TimeoutError" ? "timed out" : "could not be reached";
    throw new ProviderError(`The AI provider ${reason}. Check OPENAI_BASE_URL and your network, or switch to Offline practice in Settings.`, 502);
  }

  if (!response.ok) {
    const hint =
      response.status === 401 || response.status === 403
        ? "The provider rejected the credentials."
        : response.status === 404
          ? "The endpoint or model was not found. Check OPENAI_BASE_URL and OPENAI_MODEL."
          : response.status === 429
            ? "The provider rate limit or quota was reached."
            : "The provider returned an error.";
    throw new ProviderError(`${hint} (HTTP ${response.status}) You can switch to Offline practice in Settings.`, 502);
  }

  let data: unknown;
  try {
    data = await response.json();
  } catch {
    throw new ProviderError("The AI provider returned a response that was not valid JSON.", 502);
  }
  const content = (data as { choices?: { message?: { content?: unknown } }[] })?.choices?.[0]?.message?.content;
  if (typeof content !== "string" || !content.trim()) {
    throw new ProviderError("The AI provider returned an empty or unexpected response.", 502);
  }
  return content.trim();
}
