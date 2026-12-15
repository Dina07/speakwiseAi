import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import {
  GRAMMAR_LESSONS,
  SCENARIOS,
  VOCABULARY,
  analyzeMessageText,
  buildVocabularyQuiz,
  builtInRespond,
  checkGrammarExercise,
  checkSentence,
  checkVocabularyUsage,
  findVocabulary,
  measureFluencyText,
} from "../lib/practice.ts";
import { buildMessages, callProvider, ProviderError } from "../lib/ai.ts";
import { getDisplayName } from "../lib/display-name.ts";
import { describeProvider, getProviderConfig } from "../lib/provider-config.ts";
import { callAnthropic, toAnthropicRequest } from "../lib/anthropic.ts";
import Anthropic from "@anthropic-ai/sdk";

const ids = (text) => checkSentence(text).map((f) => f.ruleId);

test("every grammar exercise has its answer among the options", () => {
  for (const lesson of GRAMMAR_LESSONS) {
    assert.ok(lesson.exercises.length >= 3, lesson.id);
    for (const ex of lesson.exercises) {
      assert.ok(ex.options.includes(ex.answer), `${lesson.id}/${ex.id}`);
      assert.equal(checkGrammarExercise(lesson.id, ex.id, ex.answer).correct, true);
    }
  }
  assert.equal(checkGrammarExercise("subject-verb", "sv-1", "send").correct, false);
  assert.equal(checkGrammarExercise("nope", "x", "y"), null);
});

test("pattern checker finds common mistakes", () => {
  assert.deepEqual(ids("He don't like it."), ["third-person-dont"]);
  assert.deepEqual(ids("I am agree with you."), ["am-agree"]);
  assert.deepEqual(ids("Let's discuss about the plan."), ["discuss-about"]);
  assert.deepEqual(ids("This is more better."), ["double-comparative"]);
  assert.deepEqual(ids("I have worked here since 3 years."), ["since-duration"]);
  assert.deepEqual(ids("She has went home."), ["have-past"]);
  assert.deepEqual(ids("I didn't went there."), ["did-past"]);
  assert.deepEqual(ids("Did you saw it?"), ["did-past"]);
  assert.deepEqual(ids("Please explain me the issue."), ["explain-me"]);
  assert.deepEqual(ids("It takes a hour."), ["a-vowel-sound"]);
  assert.deepEqual(ids("He is one of my colleague."), ["one-of-singular"]);
  const suggestion = checkSentence("Did you saw it?")[0].suggestion;
  assert.equal(suggestion, "Did you see");
});

test("pattern checker avoids false positives on correct sentences", () => {
  const correct = [
    "He doesn't like it.",
    "I agree with you.",
    "We discussed the plan.",
    "This is much better.",
    "I have worked here since 2022.",
    "She has gone home.",
    "Could he have known?",
    "Does it have a test?",
    "She will have to wait.",
    "It takes an hour.",
    "He is one of my colleagues.",
    "We need a user guide and an update.",
    "We had a discussion about pricing.",
  ];
  for (const sentence of correct) assert.deepEqual(ids(sentence), [], sentence);
});

test("regional usages are style notes, not errors", () => {
  const findings = checkSentence("I will revert back after I do the needful.");
  assert.ok(findings.length >= 2);
  assert.ok(findings.every((f) => f.kind === "style"));
});

test("built-in grammar response is honest when nothing matches", () => {
  const result = builtInRespond({ task: "grammar", input: "The weather is nice." });
  assert.equal(result.source, "builtin");
  assert.match(result.sections[0].items[0], /does not mean the text is correct/);
});

test("vocabulary catalog, lookup, quiz and usage check", () => {
  assert.ok(VOCABULARY.length >= 20);
  for (const word of ["blocker", "clarify", "prioritize", "follow up"]) assert.ok(findVocabulary(word), word);
  assert.equal(findVocabulary("prioritised")?.word, "prioritize");
  for (const entry of VOCABULARY) {
    const quiz = buildVocabularyQuiz(entry.word);
    assert.equal(quiz.options.length, 4);
    assert.equal(new Set(quiz.options).size, 4);
    assert.ok(quiz.options.includes(entry.meaning));
  }
  assert.equal(checkVocabularyUsage("follow up", "I followed up with the client.").containsWord, true);
  assert.equal(checkVocabularyUsage("blocker", "Nothing is blocking me.").containsWord, false);
  const topic = builtInRespond({ task: "vocabulary", input: "negotiation" });
  assert.match(topic.title, /negotiation/);
});

test("scenarios advance through fixed turns and then finish", () => {
  assert.ok(SCENARIOS.length >= 4);
  const scenario = SCENARIOS[0];
  let turn = 0;
  for (let i = 0; i < scenario.turns.length; i++) {
    const result = builtInRespond({ task: "roleplay", input: "hi", turn, scenarioId: scenario.id });
    assert.equal(result.sections[0].items[0], scenario.turns[i].prompt);
    assert.equal(result.next.done, false);
    assert.match(result.notice, /does not react/);
    turn = result.next.turn;
  }
  const end = builtInRespond({ task: "roleplay", input: "bye", turn, scenarioId: scenario.id });
  assert.equal(end.next.done, true);
});

test("meeting and pronunciation built-ins do not claim analysis", () => {
  assert.match(builtInRespond({ task: "meeting", input: "A: hi" }).notice, /does not analyse/);
  const pron = builtInRespond({ task: "pronunciation", input: "I think this works" });
  assert.match(pron.notice, /No audio was analysed/);
  assert.ok(pron.sections.some((s) => s.heading.includes("th")));
});

test("measurements are plain arithmetic", () => {
  assert.deepEqual(measureFluencyText("one two three four", 60), { words: 4, wpm: 4 });
  assert.equal(measureFluencyText("hello", 2).wpm, null);
  const stats = analyzeMessageText("Short one. This is the second sentence here!");
  assert.equal(stats.sentences, 2);
  assert.equal(stats.longestSentence, 6);
});

test("display name comes only from env files and defaults to User", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "speakwise-"));
  assert.equal(getDisplayName(dir), "User");
  writeFileSync(path.join(dir, ".env"), "USERNAME=Asha\n");
  assert.equal(getDisplayName(dir), "Asha");
  writeFileSync(path.join(dir, ".env.local"), "USERNAME=\n");
  assert.equal(getDisplayName(dir), "User");
});

test("provider config: .env.local blank key overrides .env", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "speakwise-"));
  writeFileSync(path.join(dir, ".env"), "OPENAI_API_KEY=sk-test\nOPENAI_BASE_URL=http://127.0.0.1:11434/v1/\n");
  writeFileSync(path.join(dir, ".env.local"), "OPENAI_API_KEY=\n");
  const config = getProviderConfig(dir);
  assert.equal(config.apiKey, "");
  assert.equal(config.baseUrl, "http://127.0.0.1:11434/v1");
});

test("AI messages include task instructions and the scenario", () => {
  const messages = buildMessages("roleplay", "Hello", [{ role: "assistant", content: "Hi" }], "client-status", "gentle");
  assert.equal(messages[0].role, "system");
  assert.match(messages[0].content, /Client status call/);
  assert.match(messages[0].content, /gentle/);
  assert.deepEqual(messages.at(-1), { role: "user", content: "Hello" });
});

// MOCK provider: these tests exercise the request path with a fake fetch. They are not real AI.
test("provider call (MOCK fetch): success, errors, and missing key", async () => {
  const external = { kind: "openai", baseUrl: "https://example.invalid/v1", model: "m", apiKey: "secret" };
  let seen;
  const ok = async (url, init) => {
    seen = { url, init };
    return new Response(JSON.stringify({ choices: [{ message: { content: " Mock reply " } }] }), { status: 200 });
  };
  assert.equal(await callProvider(external, [], ok), "Mock reply");
  assert.equal(seen.url, "https://example.invalid/v1/chat/completions");
  assert.equal(seen.init.headers.Authorization, "Bearer secret");

  await assert.rejects(callProvider(external, [], async () => new Response("", { status: 401 })), (e) => e instanceof ProviderError && /rejected the credentials/.test(e.message) && !e.message.includes("secret"));
  await assert.rejects(callProvider(external, [], async () => { throw new TypeError("fetch failed"); }), /could not be reached/);
  await assert.rejects(callProvider(external, [], async () => new Response("{}", { status: 200 })), /empty or unexpected/);
  await assert.rejects(callProvider({ ...external, apiKey: "" }, [], ok), /No API key/);

  const local = { kind: "openai", baseUrl: "http://127.0.0.1:11434/v1", model: "llama3", apiKey: "" };
  assert.equal(await callProvider(local, [], ok), "Mock reply");
  assert.equal(seen.init.headers.Authorization, undefined);
});

test("provider selection: Claude when ANTHROPIC_API_KEY is set, unless AI_PROVIDER says otherwise", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "speakwise-"));
  writeFileSync(path.join(dir, ".env.local"), "ANTHROPIC_API_KEY=sk-ant-test\nOPENAI_API_KEY=\n");
  let config = getProviderConfig(dir);
  assert.equal(config.kind, "anthropic");
  assert.equal(config.model, "claude-opus-5-5");
  writeFileSync(path.join(dir, ".env.local"), "AI_PROVIDER=openai\nANTHROPIC_API_KEY=sk-ant-test\nOPENAI_API_KEY=sk-o\n");
  config = getProviderConfig(dir);
  assert.equal(config.kind, "openai");
  assert.equal(config.apiKey, "sk-o");
  const status = describeProvider(getProviderConfig(dir));
  assert.equal(JSON.stringify(status).includes("sk-"), false);
});

test("Claude request shape moves a leading assistant turn into the system prompt", () => {
  const req = toAnthropicRequest([
    { role: "system", content: "SYS" },
    { role: "assistant", content: "Opening line" },
    { role: "user", content: "Hi" },
  ]);
  assert.match(req.system, /SYS/);
  assert.match(req.system, /Opening line/);
  assert.deepEqual(req.messages, [{ role: "user", content: "Hi" }]);
});

// MOCK Claude client: exercises request building and response handling. Not a real API call.
test("Claude call (MOCK client): request, text extraction, refusal, missing key, API errors", async () => {
  const config = { kind: "anthropic", baseUrl: "https://api.anthropic.com", model: "claude-opus-5-5", apiKey: "sk-ant-x" };
  let sent;
  const reply = (body) => ({ create: async (params) => { sent = params; return body; } });
  const ok = { stop_reason: "end_turn", content: [{ type: "thinking", thinking: "" }, { type: "text", text: " Mock Claude reply " }] };
  assert.equal(await callAnthropic(config, [{ role: "system", content: "S" }, { role: "user", content: "Hi" }], reply(ok)), "Mock Claude reply");
  assert.equal(sent.model, "claude-opus-5-5");
  assert.equal(sent.system, "S");
  assert.equal(sent.fallbacks, "default");
  assert.deepEqual(sent.betas, ["server-side-fallback-2026-07-01"]);
  assert.equal("temperature" in sent, false);

  await callAnthropic({ ...config, model: "claude-haiku-5-5" }, [{ role: "user", content: "Hi" }], reply(ok));
  assert.equal("fallbacks" in sent, false);

  await assert.rejects(callAnthropic(config, [{ role: "user", content: "x" }], reply({ stop_reason: "refusal", content: [] })), /declined/);
  await assert.rejects(callAnthropic({ ...config, apiKey: "" }, [{ role: "user", content: "x" }], reply(ok)), /ANTHROPIC_API_KEY/);
  const failing = { create: async () => { throw new Anthropic.APIConnectionError({ message: "down" }); } };
  await assert.rejects(callAnthropic(config, [{ role: "user", content: "x" }], failing), (e) => e instanceof ProviderError && /could not be reached/.test(e.message));
});
