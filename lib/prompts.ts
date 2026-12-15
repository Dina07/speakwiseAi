import type { CoachTask } from "./practice.ts";
import { findScenario } from "./practice.ts";

/*
 * Prompt building shared by the server route and the static (GitHub Pages)
 * build. Must not import Node-only modules.
 */

export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

const BASE_SYSTEM = [
  "You are SpeakWise, a friendly English speaking and workplace communication coach.",
  "Respect all varieties of English (Indian, British, American, and others) and all accents; focus on clarity and being understood, not on sounding native.",
  "Be concise, encouraging, and specific. Use short paragraphs or simple '-' bullet points.",
  "Write plain text only: the app displays replies as plain text and may read them aloud, so do not use Markdown headings, bold, italics, or tables.",
  "You only receive text. Never claim to have heard audio, assessed pronunciation, accent, emotion, or confidence from voice.",
  "Never invent scores or statistics.",
].join(" ");

const TASK_INSTRUCTIONS: Record<CoachTask, string> = {
  conversation:
    "Hold a natural practice conversation. Reply in 2-4 sentences, then ask one follow-up question. If the learner made a clear grammar or word-choice mistake, add one short line starting with 'Tip:' showing a better version.",
  roleplay:
    "Play the other person in the workplace scenario described below. Stay in character and reply in 1-3 sentences. After your in-character reply, add one line starting with 'Coach tip:' with brief feedback on the learner's last message.",
  grammar:
    "Check the learner's text for grammar and word choice. List each issue with the original, a correction, and a one-line reason. Then give a corrected version. If it is already correct, say so. Mention when a usage is regional rather than wrong.",
  vocabulary:
    "Explain the word or phrase: meaning, part of speech, two workplace example sentences, common collocations, and one quick practice question. If the input is a sentence, suggest stronger or more precise word choices.",
  pronunciation:
    "From the text only, give practical pronunciation guidance: likely difficult words, word stress (mark stressed syllables in CAPITALS), and linking. State clearly that you cannot hear the learner and are not assessing their pronunciation.",
  meeting:
    "Analyse the meeting transcript or notes provided. Summarize key decisions, action items (owner and date if stated), and communication strengths and suggestions. Only attribute words to a speaker if the transcript labels them. Do not infer emotions.",
  business:
    "Improve this workplace message for clarity, politeness, and concision. Return: 1) a rewritten version, 2) three short bullet points explaining the main changes.",
};

export const FEEDBACK_STYLES = {
  balanced: "",
  gentle: "Feedback style: gentle. Lead with what went well and limit corrections to the most important one or two.",
  direct: "Feedback style: direct. Point out every clear mistake plainly, without extra praise.",
} as const;

export function buildMessages(
  task: CoachTask,
  input: string,
  history: ChatMessage[],
  scenarioId?: string,
  feedbackStyle: keyof typeof FEEDBACK_STYLES = "balanced",
): ChatMessage[] {
  let system = `${BASE_SYSTEM}\n\n${TASK_INSTRUCTIONS[task]}`;
  if (FEEDBACK_STYLES[feedbackStyle]) system += `\n\n${FEEDBACK_STYLES[feedbackStyle]}`;
  if (task === "roleplay") {
    const scenario = scenarioId ? findScenario(scenarioId) : undefined;
    if (scenario) {
      system += `\n\nScenario: ${scenario.title}. Setting: ${scenario.setting} The learner's role: ${scenario.yourRole}. Learner's goal: ${scenario.goal}. The conversation opened with: "${scenario.turns[0].prompt}"`;
    }
  }
  const trimmedHistory = history
    .filter((m) => m.role !== "system")
    .slice(-12)
    .map((m) => ({ role: m.role, content: m.content.slice(0, 4000) }));
  return [{ role: "system", content: system }, ...trimmedHistory, { role: "user", content: input }];
}
