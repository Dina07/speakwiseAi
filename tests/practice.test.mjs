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
import { LIVE_TOPICS, START_MARKER, buildLiveMessages, parseLiveReply } from "../lib/live-coach.ts";
import { runCoach } from "../lib/coach-runner.ts";
import { buildReviewMessages, computeStats, parseReview } from "../lib/review.ts";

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

test("live coach: parses structured replies and falls back to plain text", () => {
  const turn = parseLiveReply('{"reply":"Nice! Try again?","correction_original":"I have went","correction_better":"I went","correction_why":"Past simple."}');
  assert.equal(turn.reply, "Nice! Try again?");
  assert.deepEqual(turn.correction, { original: "I have went", better: "I went", why: "Past simple." });
  assert.equal(parseLiveReply('{"reply":"Good.","correction_original":"","correction_better":"","correction_why":""}').correction, null);
  assert.deepEqual(parseLiveReply("Just text"), { reply: "Just text", correction: null });
  assert.equal(parseLiveReply('Sure: {"reply":"Hi","correction_original":"","correction_better":"","correction_why":""}').reply, "Hi");
});

test("live coach: prompt includes name, level, topic, and start marker", () => {
  const msgs = buildLiveMessages({ topicId: "client-status", level: "beginner", name: "Asha", history: [], input: "" });
  assert.match(msgs[0].content, /Asha/);
  assert.match(msgs[0].content, /Beginner/);
  assert.match(msgs[0].content, /Client status call/);
  assert.equal(msgs.at(-1).content, START_MARKER);
  assert.ok(LIVE_TOPICS.length >= 8);
});

// MOCK AI: runCoach routing with a fake call function. Not real AI.
test("runCoach (MOCK AI): live turn, summary, offline fallback", async () => {
  let lastOptions;
  const deps = {
    hasKey: true,
    modelLabel: "mock",
    call: async (_messages, options) => {
      lastOptions = options;
      return options?.jsonSchema
        ? '{"reply":"Hello!","correction_original":"","correction_better":"","correction_why":""}'
        : "Summary text";
    },
  };
  const live = await runCoach({ engine: "auto", task: "live", input: "", topicId: "free" }, deps);
  assert.equal(live.text, "Hello!");
  assert.ok(lastOptions.jsonSchema);
  const summary = await runCoach({ engine: "auto", task: "live-summary", input: "", history: [{ role: "user", content: "hi" }] }, deps);
  assert.equal(summary.text, "Summary text");
  await assert.rejects(runCoach({ engine: "auto", task: "live-summary", input: "", history: [] }, deps), /Say something first/);
  const offline = await runCoach({ engine: "builtin", task: "live", input: "", topicId: "interview-intro", turn: 0 }, deps);
  assert.equal(offline.source, "builtin");
  assert.match(offline.sections[0].items[0], /tell me a little about yourself/);
  const noKey = await runCoach({ engine: "auto", task: "live", input: "", topicId: "free" }, { ...deps, hasKey: false });
  assert.equal(noKey.source, "builtin");
});

test("review stats: turns, words, rate, share, fillers (arithmetic only)", () => {
  const segs = [
    { speaker: "others", text: "Can you give us an update", start: 0, end: 2000 },
    { speaker: "me", text: "um yesterday I basically fixed the bug", start: 3000, end: 8000 },
    { speaker: "me", text: "and um today I will test it", start: 8000, end: 13000 },
    { speaker: "others", text: "Great thanks", start: 14000, end: 15000 },
  ];
  const stats = computeStats(segs);
  assert.equal(stats.myTurns, 1);
  assert.equal(stats.myWords, 14);
  assert.equal(stats.othersWords, 8);
  assert.equal(stats.mySpeakingSeconds, 10);
  assert.equal(stats.myWordsPerMinute, 84);
  assert.equal(stats.myShareOfWords, 64);
  assert.equal(stats.totalSeconds, 15);
  assert.deepEqual(stats.fillers.find((f) => f.phrase === "um"), { phrase: "um", count: 2 });
  assert.equal(computeStats([{ speaker: "me", text: "hi", start: 0, end: 1000 }]).myWordsPerMinute, null);
});

test("review prompt: labels speakers and refuses to attribute when no ME lines", () => {
  const withMe = buildReviewMessages({ name: "Asha", contextId: "standup", focus: "being concise", segments: [{ speaker: "me", text: "I fixed it", start: 0, end: 1000 }] });
  assert.match(withMe[1].content, /ME: I fixed it/);
  assert.match(withMe[0].content, /being concise/);
  assert.match(withMe[0].content, /stand-up/);
  const noMe = buildReviewMessages({ name: "Asha", contextId: "meeting", focus: "", segments: [{ speaker: "others", text: "hello", start: 0, end: 1000 }] });
  assert.match(noMe[0].content, /No lines are marked ME/);
});

test("review parsing and runCoach (MOCK AI + offline)", async () => {
  const parsed = parseReview('{"summary":"Good","did_well":[{"point":"Clear","example":"I fixed it"}],"improve":[],"grammar":[],"phrases":["Let me summarise"],"next_steps":[]}');
  assert.equal(parsed.did_well[0].example, "I fixed it");
  assert.equal(parseReview("not json").summary, "not json");
  const segments = [{ speaker: "me", text: "He don't know the answer", start: 0, end: 2000 }];
  const offline = await runCoach({ engine: "builtin", task: "review", input: "", segments }, { hasKey: false, modelLabel: "x", call: async () => "" });
  assert.equal(offline.source, "review");
  assert.equal(offline.ai, false);
  assert.equal(offline.offlineGrammar[0].better, "He doesn't");
  let opts;
  const ai = await runCoach({ engine: "auto", task: "review", input: "", segments }, { hasKey: true, modelLabel: "mock", call: async (_m, o) => { opts = o; return '{"summary":"S","did_well":[],"improve":[],"grammar":[],"phrases":[],"next_steps":[]}'; } });
  assert.equal(ai.analysis.summary, "S");
  assert.equal(opts.effort, "medium");
  assert.ok(opts.jsonSchema);
  await assert.rejects(runCoach({ engine: "auto", task: "review", input: "", segments: [] }, { hasKey: true, modelLabel: "m", call: async () => "" }), /Nothing was transcribed/);
});
