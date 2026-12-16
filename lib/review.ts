/*
 * Listen & Review: analysis of a transcribed conversation (meeting, stand-up,
 * call). The transcript comes from browser speech recognition, segment by
 * segment, each labeled "me" or "others" by the learner. Feedback is only
 * attributed to the learner's own lines. Browser-safe: no Node-only imports.
 */
import { checkSentence } from "./practice.ts";
import type { ChatMessage } from "./prompts.ts";

export type Speaker = "me" | "others";
export type Segment = { speaker: Speaker; text: string; start: number; end: number };

export const REVIEW_CONTEXTS = [
  { id: "standup", label: "Stand-up" },
  { id: "meeting", label: "Team meeting" },
  { id: "client", label: "Client call" },
  { id: "one-on-one", label: "One-to-one" },
  { id: "interview", label: "Interview" },
  { id: "presentation", label: "Presentation" },
  { id: "conversation", label: "Other conversation" },
] as const;

const FILLERS = ["um", "uh", "erm", "hmm", "like", "you know", "basically", "actually", "literally", "i mean", "sort of", "kind of", "so yeah"];
const HEDGES = ["i think maybe", "i guess", "maybe", "probably", "just", "a little bit", "i'm not sure but", "sorry"];

function words(text: string): string[] {
  return text.toLowerCase().match(/[a-z0-9']+/g) ?? [];
}

function countPhrases(text: string, phrases: string[]): { phrase: string; count: number }[] {
  const lower = ` ${words(text).join(" ")} `;
  return phrases
    .map((phrase) => ({ phrase, count: lower.split(` ${phrase} `).length - 1 }))
    .filter((p) => p.count > 0)
    .sort((a, b) => b.count - a.count);
}

export type ReviewStats = {
  totalSeconds: number;
  myTurns: number;
  myWords: number;
  othersWords: number;
  mySpeakingSeconds: number;
  myWordsPerMinute: number | null;
  myShareOfWords: number | null;
  longestTurnWords: number;
  fillers: { phrase: string; count: number }[];
  hedges: { phrase: string; count: number }[];
};

/** Arithmetic only, from the transcript and timestamps (milliseconds). */
export function computeStats(segments: Segment[]): ReviewStats {
  const mine = segments.filter((s) => s.speaker === "me");
  const others = segments.filter((s) => s.speaker === "others");
  // Consecutive "me" segments form one turn.
  const turns: Segment[][] = [];
  segments.forEach((s, i) => {
    if (s.speaker !== "me") return;
    if (i > 0 && segments[i - 1].speaker === "me" && turns.length) turns[turns.length - 1].push(s);
    else turns.push([s]);
  });
  const myText = mine.map((s) => s.text).join(" ");
  const myWords = words(myText).length;
  const othersWords = words(others.map((s) => s.text).join(" ")).length;
  const mySpeakingSeconds = Math.round(mine.reduce((sum, s) => sum + Math.max(0, s.end - s.start), 0) / 1000);
  const totalSeconds = segments.length ? Math.round((segments[segments.length - 1].end - segments[0].start) / 1000) : 0;
  return {
    totalSeconds,
    myTurns: turns.length,
    myWords,
    othersWords,
    mySpeakingSeconds,
    myWordsPerMinute: mySpeakingSeconds >= 10 ? Math.round((myWords / mySpeakingSeconds) * 60) : null,
    myShareOfWords: myWords + othersWords > 0 && othersWords > 0 ? Math.round((myWords / (myWords + othersWords)) * 100) : null,
    longestTurnWords: turns.reduce((max, t) => Math.max(max, words(t.map((s) => s.text).join(" ")).length), 0),
    fillers: countPhrases(myText, FILLERS),
    hedges: countPhrases(myText, HEDGES),
  };
}

/* ---------- AI review ---------- */

export type ReviewAnalysis = {
  summary: string;
  did_well: { point: string; example: string }[];
  improve: { point: string; example: string; better: string }[];
  grammar: { said: string; better: string; why: string }[];
  phrases: string[];
  next_steps: string[];
};

const item = (props: Record<string, string>) => ({
  type: "object",
  properties: Object.fromEntries(Object.entries(props).map(([k, d]) => [k, { type: "string", description: d }])),
  required: Object.keys(props),
  additionalProperties: false,
});

export const REVIEW_SCHEMA = {
  type: "object",
  properties: {
    summary: { type: "string", description: "2-3 sentence overall impression, addressed to the learner." },
    did_well: { type: "array", items: item({ point: "What they did well.", example: "Exact quote from their lines, or empty." }) },
    improve: {
      type: "array",
      items: item({ point: "What to improve.", example: "Exact quote from their lines, or empty.", better: "How they could say it instead." }),
    },
    grammar: { type: "array", items: item({ said: "Their exact words.", better: "Corrected version.", why: "Short reason." }) },
    phrases: { type: "array", items: { type: "string" }, description: "Useful phrases for this kind of conversation." },
    next_steps: { type: "array", items: { type: "string" }, description: "Specific things to practise next." },
  },
  required: ["summary", "did_well", "improve", "grammar", "phrases", "next_steps"],
  additionalProperties: false,
} as const;

function clock(ms: number, startMs: number): string {
  const s = Math.max(0, Math.round((ms - startMs) / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export function buildReviewMessages(options: { name: string; contextId: string; focus: string; segments: Segment[] }): ChatMessage[] {
  const { segments } = options;
  const start = segments[0]?.start ?? 0;
  const context = REVIEW_CONTEXTS.find((c) => c.id === options.contextId)?.label ?? "Conversation";
  const stats = computeStats(segments);
  const hasMe = segments.some((s) => s.speaker === "me");
  const transcript = segments
    .map((s) => `[${clock(s.start, start)}] ${s.speaker === "me" ? "ME" : "OTHERS"}: ${s.text}`)
    .join("\n")
    .slice(-60_000);

  const system = [
    `You are SpeakWise, an encouraging but honest workplace communication coach. Review how ${options.name} (the lines marked ME) communicated in this ${context.toLowerCase()}.`,
    "The transcript comes from browser speech recognition: ignore punctuation, capitalisation, and obvious recognition errors, and never correct them. Recognition often drops filler sounds, so do not claim the learner used none.",
    "Lines marked OTHERS are other people (possibly several). Use them only as context. Never give feedback on OTHERS' words, and never attribute their words to the learner.",
    hasMe
      ? "Base every point on the ME lines. Every 'example' and 'said' value must be an exact quote from a ME line; use an empty string rather than inventing one."
      : "No lines are marked ME, so you cannot tell which words are the learner's. Say so in the summary, give only general advice for this kind of conversation, and leave did_well examples, improve examples, and grammar empty.",
    "Respect Indian, British, American and other Englishes: a usage that is standard in a variety is not a mistake, though you may suggest a clearer international option.",
    "Look at: clarity and structure (main point first?), conciseness, grammar and word choice, politeness and tone of wording, confident vs. hesitant language, whether they answered questions directly, asked good questions, and responded to others. You receive text only: do not judge pronunciation, accent, voice, or emotion.",
    "Be specific and practical. 2-5 items in did_well and improve, up to 8 grammar fixes (most important first), 3-5 phrases, 2-3 next steps. No scores, grades, or percentages beyond the measured numbers given. Plain text values, no markdown.",
    options.focus.trim() ? `The learner especially wants feedback on: ${options.focus.trim().slice(0, 300)}` : "",
    "",
    "Measured from the transcript (use these numbers if relevant, never invent others):",
    `- Learner's words: ${stats.myWords} in ${stats.myTurns} turns; longest turn ${stats.longestTurnWords} words.`,
    stats.myWordsPerMinute ? `- Learner's speaking rate: about ${stats.myWordsPerMinute} words per minute.` : "",
    stats.myShareOfWords !== null ? `- Learner's share of all words spoken: ${stats.myShareOfWords}%.` : "",
    stats.fillers.length ? `- Filler words recognised: ${stats.fillers.map((f) => `"${f.phrase}" x${f.count}`).join(", ")}.` : "",
    stats.hedges.length ? `- Hedging words: ${stats.hedges.map((f) => `"${f.phrase}" x${f.count}`).join(", ")}.` : "",
  ]
    .filter(Boolean)
    .join("\n");

  return [
    { role: "system", content: system },
    { role: "user", content: `Transcript:\n${transcript}` },
  ];
}

export function parseReview(raw: string): ReviewAnalysis {
  const text = raw.trim();
  const jsonText = text.startsWith("{") ? text : (/\{[\s\S]*\}/.exec(text)?.[0] ?? "");
  const empty: ReviewAnalysis = { summary: text, did_well: [], improve: [], grammar: [], phrases: [], next_steps: [] };
  try {
    const data = JSON.parse(jsonText) as Partial<ReviewAnalysis>;
    const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
    return {
      summary: typeof data.summary === "string" ? data.summary : "",
      did_well: arr(data.did_well),
      improve: arr(data.improve),
      grammar: arr(data.grammar),
      phrases: arr<string>(data.phrases).filter((p) => typeof p === "string"),
      next_steps: arr<string>(data.next_steps).filter((p) => typeof p === "string"),
    };
  } catch {
    return empty;
  }
}

/* ---------- Offline review (no AI) ---------- */

export function offlineGrammar(segments: Segment[]): { said: string; better: string; why: string }[] {
  return segments
    .filter((s) => s.speaker === "me")
    .flatMap((s) => checkSentence(s.text).filter((f) => f.kind === "error"))
    .slice(0, 10)
    .map((f) => ({ said: f.found, better: f.suggestion, why: f.explanation }));
}
