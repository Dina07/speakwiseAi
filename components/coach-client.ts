import type { CoachRequestBody, ReviewResult, RunResult } from "@/lib/coach-runner";

export type Engine = "auto" | "builtin" | "ai";
export type FeedbackStyle = "balanced" | "gentle" | "direct";

export type CoachResult = Exclude<RunResult, ReviewResult>;
export type CoachRequest = CoachRequestBody;

export type ProviderStatus = { provider: string; hasKey: boolean; local: boolean; model: string; host: string };

/** True in the static GitHub Pages build, which has no server route. */
export const STATIC_SITE = process.env.NEXT_PUBLIC_STATIC_EXPORT === "1";

export const CLAUDE_MODELS = [
  { id: "claude-haiku-5-5", label: "Claude Haiku 5.5 — fastest, lowest cost" },
  { id: "claude-sonnet-5-5", label: "Claude Sonnet 5.5 — balanced" },
  { id: "claude-opus-5-5", label: "Claude Opus 5.5 — most capable, higher cost" },
] as const;
const CLAUDE_MODEL_IDS = CLAUDE_MODELS.map((m) => m.id);
const DEFAULT_BROWSER_MODEL = "claude-opus-5-5";

/* Claude key for the static site: kept only in this browser's local storage. */

export function getBrowserKey(): string {
  try {
    return window.localStorage.getItem("speakwise.anthropicKey")?.trim() ?? "";
  } catch {
    return "";
  }
}

export function setBrowserKey(key: string): void {
  try {
    if (key.trim()) window.localStorage.setItem("speakwise.anthropicKey", key.trim());
    else window.localStorage.removeItem("speakwise.anthropicKey");
  } catch {
    /* storage unavailable */
  }
}

export function getBrowserModel(): string {
  return readSetting("anthropicModel", CLAUDE_MODEL_IDS, DEFAULT_BROWSER_MODEL);
}

export function setBrowserModel(model: string): void {
  writeSetting("anthropicModel", model);
}

export function browserStatus(): ProviderStatus {
  return { provider: "Claude (Anthropic)", hasKey: getBrowserKey().length > 0, local: false, model: getBrowserModel(), host: "api.anthropic.com" };
}

/*
 * Where AI requests go: the static site always runs them in the browser. The
 * laptop version uses its server (key in .env.local), unless the server has no
 * key and one was saved in this browser during setup.
 */
let serverHasKey = true;
export function setServerHasKey(value: boolean) {
  serverHasKey = value;
}
export function usesBrowserKey(): boolean {
  return STATIC_SITE || (!serverHasKey && getBrowserKey().length > 0);
}

async function send(request: CoachRequest): Promise<RunResult> {
  if (usesBrowserKey()) {
    const { runInBrowser } = await import("./static-coach");
    return runInBrowser(request);
  }
  let response: Response;
  try {
    response = await fetch("/api/coach", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request),
    });
  } catch {
    throw new Error("Could not reach the SpeakWise server. Is it still running?");
  }
  const data = (await response.json().catch(() => null)) as (RunResult & { error?: string }) | null;
  if (!response.ok || !data || data.error) {
    throw new Error(data?.error ?? `Request failed (HTTP ${response.status}).`);
  }
  return data;
}

export async function postCoach(request: CoachRequest): Promise<CoachResult> {
  const result = await send(request);
  if (result.source === "review") throw new Error("Unexpected review result.");
  return result;
}

export async function postReview(request: Omit<CoachRequest, "task" | "input">): Promise<ReviewResult> {
  const result = await send({ ...request, task: "review", input: "" });
  if (result.source !== "review") throw new Error("Unexpected result.");
  return result;
}

/** Plain text version of a result, used for speech synthesis and chat history. */
export function resultToText(result: CoachResult): string {
  if (result.source === "ai") return result.text;
  return result.sections.map((s) => s.items.join(" ")).join(" ");
}

export function readSetting<T extends string>(key: string, allowed: readonly T[], fallback: T): T {
  try {
    const value = window.localStorage.getItem(`speakwise.${key}`);
    return value && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
  } catch {
    return fallback;
  }
}

export function writeSetting(key: string, value: string): void {
  try {
    window.localStorage.setItem(`speakwise.${key}`, value);
  } catch {
    /* storage unavailable: setting lasts for this session only */
  }
}

export function clearSettings(): void {
  try {
    for (const key of Object.keys(window.localStorage)) {
      if (key.startsWith("speakwise.")) window.localStorage.removeItem(key);
    }
  } catch {
    /* ignore */
  }
}
