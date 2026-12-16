/*
 * Live Coach: a spoken, turn-by-turn conversation where the coach replies,
 * corrects the most useful mistake, and asks the learner to try again.
 * Shared by the server route and the static GitHub Pages build, so it must not
 * import Node-only modules.
 */
import { SCENARIOS, builtInRespond, findScenario, type BuiltInResult } from "./practice.ts";
import type { ChatMessage } from "./prompts.ts";

export type LiveLevel = "beginner" | "intermediate" | "advanced";

export type LiveTopic = { id: string; label: string; blurb: string; scenarioId?: string };

export const LIVE_TOPICS: LiveTopic[] = [
  { id: "free", label: "Free conversation", blurb: "Chat about your day, work, or anything you like." },
  { id: "small-talk", label: "Small talk at work", blurb: "Coffee-break chat with a friendly colleague." },
  { id: "explain-work", label: "Explain your work", blurb: "Describe your job and projects clearly." },
  ...SCENARIOS.map((s) => ({ id: s.id, label: s.title, blurb: s.goal, scenarioId: s.id })),
];

export function findLiveTopic(id: string): LiveTopic {
  return LIVE_TOPICS.find((t) => t.id === id) ?? LIVE_TOPICS[0];
}

export type LiveCorrection = { original: string; better: string; why: string };
export type LiveTurn = { reply: string; correction: LiveCorrection | null };

/** JSON schema for Claude structured outputs. */
export const LIVE_SCHEMA = {
  type: "object",
  properties: {
    reply: { type: "string", description: "What the coach says aloud." },
    correction_original: { type: "string", description: "The learner's exact words that need fixing, or empty." },
    correction_better: { type: "string", description: "The improved version, or empty." },
    correction_why: { type: "string", description: "A short reason, or empty." },
  },
  required: ["reply", "correction_original", "correction_better", "correction_why"],
  additionalProperties: false,
} as const;

const LEVELS: Record<LiveLevel, string> = {
  beginner: "Beginner: use simple, common words and short sentences. Speak slowly and clearly. Be extra encouraging.",
  intermediate: "Intermediate: use everyday workplace English. Introduce a useful phrase now and then.",
  advanced: "Advanced: use natural, idiomatic workplace English. Push for precise word choice and more complex sentences.",
};

const STYLES = {
  balanced: "Correct the single most useful mistake in each turn.",
  gentle: "Only correct mistakes that make the meaning unclear or sound clearly wrong. Lead with encouragement.",
  direct: "Correct the most important mistake every time there is one, plainly and without extra praise.",
} as const;

export const START_MARKER = "[The learner has just started the session.]";

export function buildLiveMessages(options: {
  topicId: string;
  level: LiveLevel;
  name: string;
  feedbackStyle?: keyof typeof STYLES;
  history: { role: "user" | "assistant"; content: string }[];
  input: string;
}): ChatMessage[] {
  const topic = findLiveTopic(options.topicId);
  const scenario = topic.scenarioId ? findScenario(topic.scenarioId) : undefined;
  const topicText = scenario
    ? `Roleplay: ${scenario.title}. Setting: ${scenario.setting} You play the other person in character; the learner's role is "${scenario.yourRole}" and their goal is: ${scenario.goal} Your first line is close to: "${scenario.turns[0].prompt}"`
    : `Topic: ${topic.label}. ${topic.blurb}`;

  const system = [
    `You are SpeakWise, a warm, patient English speaking coach in a live voice conversation with ${options.name}.`,
    "The learner's words come from speech recognition: ignore punctuation, capitalisation, spelling, and obvious recognition glitches. Never correct those.",
    "Focus on grammar, word choice, and natural phrasing for the workplace. Respect Indian, British, American and other Englishes: a usage that is standard in a variety is not a mistake, though you may mention a clearer international option.",
    "You only receive text. Never claim to hear or judge pronunciation, accent, tone, or confidence.",
    LEVELS[options.level],
    STYLES[options.feedbackStyle ?? "balanced"],
    topicText,
    "",
    "Return JSON with these fields:",
    "- reply: what you say aloud. 1 to 3 short spoken sentences. No lists, no markdown, no emoji. Respond to what they said, then ask one question to keep them talking. If you made a correction, end by inviting them to say the better sentence (for example: \"Can you try saying that again?\").",
    "- correction_original, correction_better, correction_why: the one most useful fix from their LAST message: their exact words, the improved version, and a reason in under 15 words. Use empty strings when nothing important needs fixing.",
    "If they repeat a corrected sentence well, praise them briefly and move on. If they ask about English (a word's meaning, how to say something), teach it simply with one example, then continue the conversation.",
    `On the first turn (${START_MARKER}), greet ${options.name} in one sentence and ask your first question; leave the correction fields empty.`,
  ].join("\n");

  const history = options.history.slice(-20).map((m) => ({ role: m.role, content: m.content.slice(0, 2000) }));
  return [
    { role: "system", content: system },
    ...history,
    { role: "user", content: options.input.trim() || START_MARKER },
  ];
}

/** Parses the model's JSON reply. Falls back to treating the text as the reply. */
export function parseLiveReply(raw: string): LiveTurn {
  const text = raw.trim();
  const jsonText = text.startsWith("{") ? text : (/\{[\s\S]*\}/.exec(text)?.[0] ?? "");
  try {
    const data = JSON.parse(jsonText) as Record<string, unknown>;
    const s = (k: string) => (typeof data[k] === "string" ? (data[k] as string).trim() : "");
    const reply = s("reply");
    if (reply) {
      const correction =
        s("correction_original") && s("correction_better") && s("correction_original") !== s("correction_better")
          ? { original: s("correction_original"), better: s("correction_better"), why: s("correction_why") }
          : null;
      return { reply, correction };
    }
  } catch {
    /* not JSON */
  }
  return { reply: text, correction: null };
}

export function buildSummaryMessages(name: string, transcript: { role: "user" | "assistant"; content: string }[]): ChatMessage[] {
  const lines = transcript
    .slice(-60)
    .map((m) => `${m.role === "user" ? "Learner" : "Coach"}: ${m.content.slice(0, 1000)}`)
    .join("\n");
  return [
    {
      role: "system",
      content: [
        `You are SpeakWise, an English speaking coach. Write a short end-of-session summary for ${name}, based only on the conversation below.`,
        "Plain text with '-' bullets, no markdown headings or bold. Sections, each with a short label line:",
        "What went well (1-2 points).",
        "Corrections to remember: up to 5, each as: what they said -> better version. Only mistakes that actually appear in the learner's lines.",
        "Useful phrases: 3 phrases they could use next time on this topic.",
        "Next step: one specific thing to practise.",
        "No scores or percentages. The learner's lines came from speech recognition, so ignore punctuation and recognition glitches.",
      ].join("\n"),
    },
    { role: "user", content: `Conversation:\n${lines}` },
  ];
}

/** Offline fallback: fixed prompts (or fixed scenario lines). It cannot correct the learner. */
export function liveBuiltIn(topicId: string, turn: number): BuiltInResult {
  const topic = findLiveTopic(topicId);
  return topic.scenarioId
    ? builtInRespond({ task: "roleplay", input: "", turn, scenarioId: topic.scenarioId })
    : builtInRespond({ task: "conversation", input: "", turn });
}
