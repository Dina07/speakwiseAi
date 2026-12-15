#!/usr/bin/env node
/*
 * Production start for SpeakWise AI.
 *  - Requires an existing production build (`npm run build`).
 *  - Binds to 127.0.0.1:9999 by default (HOST / PORT in .env.local can change it).
 *  - Only when START_OLLAMA=true: reuses a running local Ollama service or tries
 *    to start an already-installed `ollama serve`. It never downloads anything.
 */
import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const DEFAULT_HOST = "127.0.0.1";
export const DEFAULT_PORT = 9999;
export const OLLAMA_URL = "http://127.0.0.1:11434";

export function parseEnvText(text) {
  const result = {};
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const match = /^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(line);
    if (!match) continue;
    let value = match[2];
    const quote = value[0];
    if ((quote === '"' || quote === "'") && value.endsWith(quote) && value.length >= 2) {
      value = value.slice(1, -1);
    } else {
      const hash = value.search(/\s#/);
      if (hash >= 0) value = value.slice(0, hash);
      value = value.trim();
    }
    result[match[1]] = value;
  }
  return result;
}

export function readAppEnv(cwd) {
  const read = (name) => {
    try {
      return parseEnvText(readFileSync(path.join(cwd, name), "utf8"));
    } catch {
      return {};
    }
  };
  return { ...read(".env"), ...read(".env.local") };
}

export function shouldStartOllama(env) {
  return String(env.START_OLLAMA ?? "").trim().toLowerCase() === "true";
}

export function resolveServerOptions(env) {
  const host = String(env.HOST ?? "").trim() || DEFAULT_HOST;
  const port = Number.parseInt(String(env.PORT ?? ""), 10);
  return { host, port: Number.isInteger(port) && port > 0 && port < 65536 ? port : DEFAULT_PORT };
}

export function buildNextArgs({ host, port }) {
  return ["start", "-H", host, "-p", String(port)];
}

export function hasProductionBuild(cwd) {
  return existsSync(path.join(cwd, ".next", "BUILD_ID"));
}

export async function isOllamaRunning(fetchImpl = fetch, baseUrl = OLLAMA_URL) {
  try {
    const response = await fetchImpl(`${baseUrl}/api/version`, { signal: AbortSignal.timeout(1500) });
    return response.ok;
  } catch {
    return false;
  }
}

async function ensureOllama() {
  if (await isOllamaRunning()) {
    console.log(`[speakwise] Reusing the Ollama service at ${OLLAMA_URL}.`);
    return null;
  }
  console.log("[speakwise] START_OLLAMA=true: starting the installed `ollama serve`…");
  const child = spawn("ollama", ["serve"], { stdio: "ignore", windowsHide: true });
  const started = await new Promise((resolve) => {
    child.once("error", () => resolve(false));
    child.once("spawn", () => resolve(true));
  });
  if (!started) {
    console.warn("[speakwise] Ollama is not installed or not on PATH. Continuing without it; built-in practice still works.");
    return null;
  }
  for (let i = 0; i < 20; i++) {
    if (await isOllamaRunning()) {
      console.log("[speakwise] Ollama is ready.");
      return child;
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  console.warn("[speakwise] Ollama did not respond within 10 seconds. Continuing; AI requests to it may fail.");
  return child;
}

async function main() {
  const cwd = process.cwd();
  if (!hasProductionBuild(cwd)) {
    console.error("[speakwise] No production build found. Run `npm run build` first (or use `npm run dev`).");
    process.exit(1);
  }
  const env = readAppEnv(cwd);
  const ollama = shouldStartOllama(env) ? await ensureOllama() : null;
  const options = resolveServerOptions(env);
  const nextBin = path.join(cwd, "node_modules", "next", "dist", "bin", "next");
  console.log(`[speakwise] Starting on http://${options.host}:${options.port}`);
  const server = spawn(process.execPath, [nextBin, ...buildNextArgs(options)], { stdio: "inherit" });

  const shutdown = () => {
    server.kill();
    ollama?.kill();
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
  server.on("exit", (code) => {
    ollama?.kill();
    process.exit(code ?? 0);
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}
