import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import {
  buildNextArgs,
  hasProductionBuild,
  isOllamaRunning,
  parseEnvText,
  readAppEnv,
  resolveServerOptions,
  shouldStartOllama,
} from "../scripts/start.mjs";

test("defaults to 127.0.0.1:9999", () => {
  assert.deepEqual(resolveServerOptions({}), { host: "127.0.0.1", port: 9999 });
  assert.deepEqual(buildNextArgs(resolveServerOptions({})), ["start", "-H", "127.0.0.1", "-p", "9999"]);
});

test("rejects invalid ports", () => {
  assert.equal(resolveServerOptions({ PORT: "abc" }).port, 9999);
  assert.equal(resolveServerOptions({ PORT: "70000" }).port, 9999);
  assert.equal(resolveServerOptions({ PORT: "3000" }).port, 3000);
});

test("Ollama is opt-in only", () => {
  assert.equal(shouldStartOllama({}), false);
  assert.equal(shouldStartOllama({ START_OLLAMA: "false" }), false);
  assert.equal(shouldStartOllama({ START_OLLAMA: "1" }), false);
  assert.equal(shouldStartOllama({ START_OLLAMA: "TRUE" }), true);
});

test("parses env text with quotes, comments and blanks", () => {
  const env = parseEnvText('# c\nA=1\nB="two words"\nC=\nexport D=x # note\nbad line');
  assert.deepEqual(env, { A: "1", B: "two words", C: "", D: "x" });
});

test(".env.local overrides .env, including blank values", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "speakwise-"));
  writeFileSync(path.join(dir, ".env"), "USERNAME=FromEnv\nSTART_OLLAMA=true\n");
  writeFileSync(path.join(dir, ".env.local"), "START_OLLAMA=\n");
  const env = readAppEnv(dir);
  assert.equal(env.USERNAME, "FromEnv");
  assert.equal(env.START_OLLAMA, "");
  assert.equal(shouldStartOllama(env), false);
});

test("detects a production build by BUILD_ID", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "speakwise-"));
  assert.equal(hasProductionBuild(dir), false);
  mkdirSync(path.join(dir, ".next"));
  writeFileSync(path.join(dir, ".next", "BUILD_ID"), "x");
  assert.equal(hasProductionBuild(dir), true);
});

test("Ollama check handles unreachable and healthy services (mock fetch)", async () => {
  assert.equal(await isOllamaRunning(async () => { throw new Error("ECONNREFUSED"); }), false);
  assert.equal(await isOllamaRunning(async () => new Response("{}", { status: 200 })), true);
  assert.equal(await isOllamaRunning(async () => new Response("", { status: 500 })), false);
});
