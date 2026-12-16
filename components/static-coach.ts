"use client";

/*
 * Browser-only coaching for the static GitHub Pages build, where there is no
 * server route. Built-in practice runs locally; AI requests go straight from
 * this browser to the Claude API using the key the user saved in Settings.
 * Loaded with a dynamic import, so the local/server build never bundles it.
 */
import Anthropic from "@anthropic-ai/sdk";
import { callAnthropic } from "@/lib/anthropic";
import { runCoach, type RunResult } from "@/lib/coach-runner";
import { ProviderError } from "@/lib/provider-error";
import { getBrowserKey, getBrowserModel, type CoachRequest } from "./coach-client";

export async function runInBrowser(request: CoachRequest): Promise<RunResult> {
  const key = getBrowserKey();
  const model = getBrowserModel();
  try {
    return await runCoach(request, {
      hasKey: key.length > 0,
      modelLabel: `${model} (called from this browser)`,
      call: (messages, options) => {
        if (!key) {
          throw new ProviderError("No Claude API key is saved in this browser. Add one in Settings, or switch to offline practice.", 400);
        }
        const client = new Anthropic({ apiKey: key, dangerouslyAllowBrowser: true, timeout: 60_000 }).beta.messages;
        return callAnthropic(
          { kind: "anthropic", baseUrl: "https://api.anthropic.com", model, apiKey: key },
          messages,
          client,
          { key: "the Claude API key in Settings", model: "the model in Settings" },
          options,
        );
      },
    });
  } catch (error) {
    throw new Error(error instanceof ProviderError ? error.message : "Unexpected error while contacting Claude.");
  }
}

/**
 * Checks a key by listing models (no tokens are used). Returns null when the
 * key works, or a message explaining the problem.
 */
export async function verifyKey(key: string): Promise<string | null> {
  try {
    const client = new Anthropic({ apiKey: key, dangerouslyAllowBrowser: true, timeout: 20_000, maxRetries: 1 });
    await client.models.list({ limit: 1 });
    return null;
  } catch (error) {
    if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) {
      return "Claude did not accept this key. Check that you copied all of it.";
    }
    if (error instanceof Anthropic.APIConnectionError) {
      return "Could not reach Claude to check the key. Check your internet connection.";
    }
    return "The key could not be checked right now.";
  }
}
