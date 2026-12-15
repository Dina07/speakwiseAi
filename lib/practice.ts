/*
 * Built-in (offline, rule-based) practice content for SpeakWise AI.
 *
 * Everything here is predefined. Nothing in this file calls an AI service,
 * listens to audio, or judges meaning. Checks are only made where a rule is
 * reliable (exact exercise answers, a small set of well-known error patterns),
 * and every result says what it can and cannot tell the learner.
 *
 * This file must stay self-contained and use only erasable TypeScript syntax so
 * that `node --experimental-strip-types` can import it in tests.
 */

export type Section = { heading: string; items: string[] };

export type BuiltInResult = {
  source: "builtin";
  title: string;
  sections: Section[];
  notice: string;
  /** Optional data the client uses to continue a fixed sequence. */
  next?: { turn: number; done: boolean };
};

/* ------------------------------------------------------------------ */
/* Grammar lessons and exercises                                       */
/* ------------------------------------------------------------------ */

export type GrammarExercise = {
  id: string;
  prompt: string;
  options: string[];
  answer: string;
  explanation: string;
};

export type GrammarLesson = {
  id: string;
  title: string;
  summary: string;
  rules: string[];
  examples: { text: string; ok: boolean; note?: string }[];
  exercises: GrammarExercise[];
};

export const GRAMMAR_LESSONS: GrammarLesson[] = [
  {
    id: "subject-verb",
    title: "Subject–verb agreement (present simple)",
    summary: "In the present simple, he / she / it and singular nouns take a verb ending in -s.",
    rules: [
      "I / you / we / they work. He / she / it works.",
      "Negatives: he / she / it does not (doesn't) + base verb.",
      "Questions: Does he / she / it + base verb?",
      "Collective nouns such as 'team' are usually singular in American English and may be singular or plural in British English.",
    ],
    examples: [
      { text: "She manages the release schedule.", ok: true },
      { text: "She manage the release schedule.", ok: false, note: "Add -s: manages." },
      { text: "He doesn't attend the stand-up.", ok: true },
      { text: "He don't attend the stand-up.", ok: false, note: "Use doesn't with he / she / it." },
    ],
    exercises: [
      {
        id: "sv-1",
        prompt: "My manager ___ a report every Friday.",
        options: ["send", "sends", "sending"],
        answer: "sends",
        explanation: "'My manager' is third person singular, so the verb takes -s.",
      },
      {
        id: "sv-2",
        prompt: "The client ___ want any changes to the design.",
        options: ["don't", "doesn't", "not"],
        answer: "doesn't",
        explanation: "Third person singular negatives use doesn't + base verb.",
      },
      {
        id: "sv-3",
        prompt: "___ your team use Jira for tracking?",
        options: ["Do", "Does", "Is"],
        answer: "Does",
        explanation: "'Your team' is treated as singular here, so the question uses Does.",
      },
    ],
  },
  {
    id: "past-simple",
    title: "Past simple and 'did'",
    summary: "Use the past simple for finished actions. After did / didn't, use the base verb.",
    rules: [
      "Affirmative: I sent the email yesterday.",
      "Negative: I didn't send the email (not 'didn't sent').",
      "Question: Did you send the email? (not 'Did you sent').",
      "Common irregular verbs: go → went, take → took, make → made, write → wrote.",
    ],
    examples: [
      { text: "We finished the migration last week.", ok: true },
      { text: "We didn't finished the migration.", ok: false, note: "After didn't, use the base verb: finish." },
      { text: "Did you see the update?", ok: true },
    ],
    exercises: [
      {
        id: "ps-1",
        prompt: "I ___ the meeting notes yesterday.",
        options: ["write", "wrote", "written"],
        answer: "wrote",
        explanation: "A finished action with 'yesterday' takes the past simple: wrote.",
      },
      {
        id: "ps-2",
        prompt: "She didn't ___ the invitation.",
        options: ["receive", "received", "receives"],
        answer: "receive",
        explanation: "After didn't, always use the base form of the verb.",
      },
      {
        id: "ps-3",
        prompt: "Did they ___ to the office on Monday?",
        options: ["went", "go", "gone"],
        answer: "go",
        explanation: "Questions with Did use the base verb: go.",
      },
    ],
  },
  {
    id: "present-perfect",
    title: "Present perfect vs past simple",
    summary: "Use the present perfect for experience or results now, and the past simple with a finished time.",
    rules: [
      "Present perfect: have / has + past participle (I have finished).",
      "Use it with: already, yet, just, ever, never, so far, since, for.",
      "Use the past simple with a finished time: yesterday, last week, in 2023, two days ago.",
      "Usage differs a little between varieties: 'Did you eat yet?' is common in American English.",
    ],
    examples: [
      { text: "I have already shared the document.", ok: true },
      { text: "I have shared the document yesterday.", ok: false, note: "With 'yesterday', use the past simple: I shared." },
      { text: "We have worked here for three years.", ok: true },
    ],
    exercises: [
      {
        id: "pp-1",
        prompt: "I ___ the slides last night.",
        options: ["have finished", "finished", "have finish"],
        answer: "finished",
        explanation: "'Last night' is a finished time, so use the past simple.",
      },
      {
        id: "pp-2",
        prompt: "She ___ in this company since 2021.",
        options: ["works", "has worked", "worked"],
        answer: "has worked",
        explanation: "'Since 2021' connects the past to now, so use the present perfect.",
      },
      {
        id: "pp-3",
        prompt: "Have you ___ the latest build?",
        options: ["tested", "test", "testing"],
        answer: "tested",
        explanation: "Present perfect uses the past participle: tested.",
      },
    ],
  },
  {
    id: "articles",
    title: "Articles: a, an, the",
    summary: "Choose a / an by the first sound, not the first letter. Use 'the' for something specific.",
    rules: [
      "Use 'an' before a vowel sound: an hour, an update, an MBA.",
      "Use 'a' before a consonant sound: a user, a university, a one-time fix.",
      "Use 'the' when the listener knows which one: the report we discussed.",
      "Many plural and uncountable nouns in general statements take no article: Feedback is useful.",
    ],
    examples: [
      { text: "We need an hour for the review.", ok: true },
      { text: "She is a user of our app.", ok: true },
      { text: "It is an unique opportunity.", ok: false, note: "'Unique' starts with a 'you' sound: a unique." },
    ],
    exercises: [
      {
        id: "ar-1",
        prompt: "Can we schedule ___ hour-long call?",
        options: ["a", "an", "the"],
        answer: "an",
        explanation: "'Hour' begins with a vowel sound (the h is silent).",
      },
      {
        id: "ar-2",
        prompt: "He studied at ___ university in Chennai.",
        options: ["a", "an", "—"],
        answer: "a",
        explanation: "'University' begins with a 'you' sound, which is a consonant sound.",
      },
      {
        id: "ar-3",
        prompt: "Please send me ___ report you mentioned this morning.",
        options: ["a", "an", "the"],
        answer: "the",
        explanation: "It is a specific report both people know about.",
      },
    ],
  },
  {
    id: "prepositions-time",
    title: "Prepositions of time: in, on, at, for, since",
    summary: "at for clock times, on for days and dates, in for months, years and parts of the day.",
    rules: [
      "at 10 a.m., at noon, at the end of the sprint",
      "on Monday, on 5 March, on the weekend (US) / at the weekend (UK)",
      "in June, in 2025, in the morning, in two days (= two days from now)",
      "for + a length of time (for three years); since + a starting point (since 2022).",
    ],
    examples: [
      { text: "The demo is on Thursday at 3 p.m.", ok: true },
      { text: "I have lived here since five years.", ok: false, note: "Use 'for' with a length of time." },
    ],
    exercises: [
      {
        id: "pt-1",
        prompt: "The deadline is ___ Friday.",
        options: ["in", "on", "at"],
        answer: "on",
        explanation: "Use 'on' with days of the week.",
      },
      {
        id: "pt-2",
        prompt: "I have been on this project ___ six months.",
        options: ["since", "for", "from"],
        answer: "for",
        explanation: "'Six months' is a length of time, so use 'for'.",
      },
      {
        id: "pt-3",
        prompt: "Let's meet ___ 4:30.",
        options: ["in", "on", "at"],
        answer: "at",
        explanation: "Use 'at' with clock times.",
      },
    ],
  },
  {
    id: "questions",
    title: "Polite question forms",
    summary: "Indirect questions sound more polite in meetings and keep statement word order.",
    rules: [
      "Direct: When is the release?",
      "Indirect: Could you tell me when the release is? (statement order: 'the release is').",
      "Do not use do / does / did inside an indirect question: 'Do you know where he works?'",
      "Softeners: Could you…, Would you mind…, I was wondering if…",
    ],
    examples: [
      { text: "Could you tell me when the meeting starts?", ok: true },
      { text: "Could you tell me when does the meeting start?", ok: false, note: "Remove 'does' and use statement order." },
    ],
    exercises: [
      {
        id: "q-1",
        prompt: "Do you know where ___?",
        options: ["is the file", "the file is", "does the file"],
        answer: "the file is",
        explanation: "Indirect questions use statement word order.",
      },
      {
        id: "q-2",
        prompt: "Would you mind ___ the agenda?",
        options: ["to share", "sharing", "share"],
        answer: "sharing",
        explanation: "'Would you mind' is followed by the -ing form.",
      },
      {
        id: "q-3",
        prompt: "I was wondering ___ you could review my pull request.",
        options: ["that", "if", "what"],
        answer: "if",
        explanation: "'I was wondering if…' introduces a polite yes/no request.",
      },
    ],
  },
];

export function findGrammarLesson(id: string): GrammarLesson | undefined {
  return GRAMMAR_LESSONS.find((lesson) => lesson.id === id);
}

export function checkGrammarExercise(
  lessonId: string,
  exerciseId: string,
  choice: string,
): { correct: boolean; answer: string; explanation: string } | null {
  const exercise = findGrammarLesson(lessonId)?.exercises.find((item) => item.id === exerciseId);
  if (!exercise) return null;
  return {
    correct: choice.trim() === exercise.answer,
    answer: exercise.answer,
    explanation: exercise.explanation,
  };
}

/* ------------------------------------------------------------------ */
/* Pattern-based sentence check                                        */
/* ------------------------------------------------------------------ */

export type PatternFinding = {
  ruleId: string;
  kind: "error" | "style";
  found: string;
  suggestion: string;
  explanation: string;
};

type PatternRule = {
  id: string;
  kind: "error" | "style";
  pattern: RegExp;
  suggest: (match: RegExpExecArray) => string;
  explanation: string;
};

const PAST_PARTICIPLES: Record<string, string> = {
  went: "gone",
  came: "come",
  did: "done",
  saw: "seen",
  took: "taken",
  gave: "given",
  wrote: "written",
  ate: "eaten",
  spoke: "spoken",
  broke: "broken",
  chose: "chosen",
  forgot: "forgotten",
  began: "begun",
  drove: "driven",
};

const PAST_TO_BASE: Record<string, string> = {
  went: "go",
  came: "come",
  saw: "see",
  took: "take",
  gave: "give",
  wrote: "write",
  made: "make",
  said: "say",
  got: "get",
  had: "have",
  sent: "send",
  told: "tell",
  thought: "think",
  bought: "buy",
  spoke: "speak",
  knew: "know",
  found: "find",
  forgot: "forget",
  understood: "understand",
};

const MODAL_LOOKBEHIND = "(?<!\\b(?:can|could|would|should|will|might|may|must|do|does|did|to)\\s)";

const PATTERN_RULES: PatternRule[] = [
  {
    id: "third-person-dont",
    kind: "error",
    pattern: /\b(he|she|it)\s+(don't|dont|do not)\b/gi,
    suggest: (m) => `${m[1]} ${/not/i.test(m[2]) ? "does not" : "doesn't"}`,
    explanation: "With he / she / it, the present simple negative uses does not (doesn't).",
  },
  {
    id: "third-person-have",
    kind: "error",
    pattern: new RegExp(`${MODAL_LOOKBEHIND}\\b(he|she|it)\\s+have\\b(?!\\s+to\\b)`, "gi"),
    suggest: (m) => `${m[1]} has`,
    explanation: "In the present simple, he / she / it takes 'has'.",
  },
  {
    id: "i-has",
    kind: "error",
    pattern: /\bI\s+has\b/g,
    suggest: () => "I have",
    explanation: "'I' takes 'have', not 'has'.",
  },
  {
    id: "people-is",
    kind: "error",
    pattern: /\bpeople\s+(is|was|has)\b/gi,
    suggest: (m) => `people ${{ is: "are", was: "were", has: "have" }[m[1].toLowerCase() as "is" | "was" | "has"]}`,
    explanation: "'People' is plural, so it takes a plural verb.",
  },
  {
    id: "am-agree",
    kind: "error",
    pattern: /\b(I\s+am|I'm|we\s+are|we're)\s+(agree|disagree)\b/gi,
    suggest: (m) => `${/^we/i.test(m[1]) ? "we" : "I"} ${m[2].toLowerCase()}`,
    explanation: "'Agree' is a verb, so it does not need 'am' / 'are'.",
  },
  {
    id: "discuss-about",
    kind: "error",
    pattern: /\b(discuss(?:ed|es|ing)?)\s+about\b/gi,
    suggest: (m) => m[1],
    explanation: "'Discuss' takes a direct object: discuss the plan (not discuss about the plan). 'A discussion about' is correct.",
  },
  {
    id: "double-comparative",
    kind: "error",
    pattern: /\bmore\s+(better|worse|easier|faster|bigger|smaller|cheaper|quicker|simpler)\b/gi,
    suggest: (m) => m[1],
    explanation: "These comparatives already mean 'more'; drop the extra 'more'.",
  },
  {
    id: "since-duration",
    kind: "error",
    pattern: /\bsince\s+((?:\d+|two|three|four|five|six|seven|eight|nine|ten|several|many|a\s+few)\s+(?:years?|months?|weeks?|days?|hours?))\b/gi,
    suggest: (m) => `for ${m[1]}`,
    explanation: "Use 'for' with a length of time and 'since' with a starting point (since 2022).",
  },
  {
    id: "have-past",
    kind: "error",
    pattern: new RegExp(`\\b(have|has|had|haven't|hasn't)\\s+(${Object.keys(PAST_PARTICIPLES).join("|")})\\b`, "gi"),
    suggest: (m) => `${m[1]} ${PAST_PARTICIPLES[m[2].toLowerCase()]}`,
    explanation: "Perfect tenses use the past participle (have gone, has written).",
  },
  {
    id: "did-past",
    kind: "error",
    pattern: new RegExp(`\\b(did|didn't|didnt|did\\s+not)\\s+(?:(you|he|she|it|we|they|I)\\s+)?(${Object.keys(PAST_TO_BASE).join("|")})\\b`, "gi"),
    suggest: (m) => `${m[1]} ${m[2] ? `${m[2]} ` : ""}${PAST_TO_BASE[m[3].toLowerCase()]}`,
    explanation: "After did / didn't, use the base form of the verb.",
  },
  {
    id: "explain-me",
    kind: "error",
    pattern: /\b(explain(?:ed|s)?)\s+(me|him|her|us|them)\b/gi,
    suggest: (m) => `${m[1]} to ${m[2]}`,
    explanation: "'Explain' needs 'to' before the person: explain to me.",
  },
  {
    id: "can-able",
    kind: "error",
    pattern: /\bcan\s+able\s+to\b/gi,
    suggest: () => "can (or: am able to)",
    explanation: "'Can' and 'be able to' mean the same; use one of them.",
  },
  {
    id: "a-vowel-sound",
    kind: "error",
    pattern: /\ba\s+(hour|hours|honest|honour|honor|MBA|FAQ|SLA|API|SDK|HR)\b/g,
    suggest: (m) => `an ${m[1]}`,
    explanation: "These words begin with a vowel sound, so they take 'an'.",
  },
  {
    id: "an-consonant-sound",
    kind: "error",
    pattern: /\ban\s+(university|user|unique|useful|usual|one-time|European|UX|URL)\b/gi,
    suggest: (m) => `a ${m[1]}`,
    explanation: "These words begin with a consonant sound ('you' or 'wun'), so they take 'a'.",
  },
  {
    id: "one-of-singular",
    kind: "error",
    pattern: /\bone\s+of\s+(my|the|our|your|his|her|their)\s+(friend|colleague|teammate|manager|project|client|customer|team|idea)\b(?!s)/gi,
    suggest: (m) => `one of ${m[1]} ${m[2]}s`,
    explanation: "'One of' is followed by a plural noun.",
  },
  {
    id: "revert-back",
    kind: "style",
    pattern: /\b(revert|reply)\s+back\b/gi,
    suggest: (m) => (m[1].toLowerCase() === "reply" ? "reply" : "reply / get back to you"),
    explanation:
      "'Revert' meaning 'reply' is common in Indian English. International readers may understand it as 'return to an earlier state', so 'reply' or 'get back to you' is clearer.",
  },
  {
    id: "do-the-needful",
    kind: "style",
    pattern: /\bdo\s+the\s+needful\b/gi,
    suggest: () => "say exactly what you need, e.g. 'please approve the request'",
    explanation: "Widely used in South Asian English; for an international audience, a specific request is clearer.",
  },
  {
    id: "prepone",
    kind: "style",
    pattern: /\bprepone(d|s)?\b/gi,
    suggest: () => "bring forward / move earlier",
    explanation: "'Prepone' is standard in Indian English but unfamiliar to many other English speakers.",
  },
];

export const PATTERN_RULE_COUNT = PATTERN_RULES.length;

export function checkSentence(text: string): PatternFinding[] {
  const findings: PatternFinding[] = [];
  for (const rule of PATTERN_RULES) {
    rule.pattern.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = rule.pattern.exec(text)) !== null) {
      findings.push({
        ruleId: rule.id,
        kind: rule.kind,
        found: match[0],
        suggestion: rule.suggest(match),
        explanation: rule.explanation,
      });
      if (!rule.pattern.global) break;
    }
  }
  return findings;
}

/* ------------------------------------------------------------------ */
/* Vocabulary                                                          */
/* ------------------------------------------------------------------ */

export type VocabularyEntry = {
  word: string;
  partOfSpeech: string;
  meaning: string;
  example: string;
  topic: "meetings" | "projects" | "email" | "collaboration" | "negotiation";
  forms: string[];
};

export const VOCABULARY: VocabularyEntry[] = [
  { word: "blocker", partOfSpeech: "noun", meaning: "a problem that stops work from moving forward", example: "My only blocker is access to the staging server.", topic: "projects", forms: ["blocker", "blockers"] },
  { word: "clarify", partOfSpeech: "verb", meaning: "to make something easier to understand by explaining it more", example: "Could you clarify what 'done' means for this task?", topic: "meetings", forms: ["clarify", "clarifies", "clarified", "clarifying", "clarification"] },
  { word: "prioritize", partOfSpeech: "verb", meaning: "to decide which tasks are most important and do them first", example: "Let's prioritize the login bug over the new dashboard.", topic: "projects", forms: ["prioritize", "prioritise", "prioritizes", "prioritised", "prioritized", "prioritizing", "prioritising", "priority"] },
  { word: "follow up", partOfSpeech: "phrasal verb", meaning: "to contact someone again to continue or check on something", example: "I'll follow up with the vendor tomorrow.", topic: "email", forms: ["follow up", "follows up", "followed up", "following up", "follow-up"] },
  { word: "agenda", partOfSpeech: "noun", meaning: "a list of topics to discuss in a meeting", example: "I've added the budget review to the agenda.", topic: "meetings", forms: ["agenda", "agendas"] },
  { word: "action item", partOfSpeech: "noun", meaning: "a specific task someone agrees to do after a meeting", example: "The action item for me is to update the test plan.", topic: "meetings", forms: ["action item", "action items"] },
  { word: "align", partOfSpeech: "verb", meaning: "to agree or make plans match between people or teams", example: "Can we align on the release date before Friday?", topic: "collaboration", forms: ["align", "aligns", "aligned", "aligning", "alignment"] },
  { word: "stakeholder", partOfSpeech: "noun", meaning: "a person who is affected by or has an interest in a project", example: "We need sign-off from all stakeholders.", topic: "projects", forms: ["stakeholder", "stakeholders"] },
  { word: "deliverable", partOfSpeech: "noun", meaning: "a piece of work that must be completed and handed over", example: "The main deliverable this sprint is the payment API.", topic: "projects", forms: ["deliverable", "deliverables"] },
  { word: "estimate", partOfSpeech: "noun / verb", meaning: "an approximate calculation of time, cost, or size", example: "My estimate is three days, including testing.", topic: "projects", forms: ["estimate", "estimates", "estimated", "estimating", "estimation"] },
  { word: "scope", partOfSpeech: "noun", meaning: "the range of work that a project includes", example: "Adding reports would expand the scope.", topic: "projects", forms: ["scope", "scoped", "scoping"] },
  { word: "bandwidth", partOfSpeech: "noun (informal)", meaning: "the time or energy a person has available for more work", example: "I don't have the bandwidth to take this on this week.", topic: "collaboration", forms: ["bandwidth"] },
  { word: "escalate", partOfSpeech: "verb", meaning: "to pass a problem to someone with more authority", example: "If the vendor doesn't respond, I'll escalate it to my manager.", topic: "collaboration", forms: ["escalate", "escalates", "escalated", "escalating", "escalation"] },
  { word: "concise", partOfSpeech: "adjective", meaning: "short and clear, without unnecessary words", example: "Please keep the summary concise.", topic: "email", forms: ["concise", "concisely"] },
  { word: "attach", partOfSpeech: "verb", meaning: "to add a file to an email or message", example: "I've attached the updated proposal.", topic: "email", forms: ["attach", "attaches", "attached", "attaching", "attachment"] },
  { word: "acknowledge", partOfSpeech: "verb", meaning: "to say that you have received or noticed something", example: "Thanks for acknowledging the issue so quickly.", topic: "email", forms: ["acknowledge", "acknowledges", "acknowledged", "acknowledging", "acknowledgement", "acknowledgment"] },
  { word: "summarize", partOfSpeech: "verb", meaning: "to give the main points briefly", example: "Let me summarize what we decided.", topic: "meetings", forms: ["summarize", "summarise", "summarizes", "summarized", "summarised", "summarizing", "summary"] },
  { word: "compromise", partOfSpeech: "noun / verb", meaning: "an agreement where each side accepts less than it wanted", example: "As a compromise, we could ship the core feature first.", topic: "negotiation", forms: ["compromise", "compromises", "compromised"] },
  { word: "trade-off", partOfSpeech: "noun", meaning: "a balance between two things you cannot have fully at the same time", example: "The trade-off is speed versus test coverage.", topic: "negotiation", forms: ["trade-off", "trade-offs", "tradeoff", "tradeoffs", "trade off"] },
  { word: "push back", partOfSpeech: "phrasal verb", meaning: "to disagree with or resist a request politely", example: "I had to push back on the unrealistic deadline.", topic: "negotiation", forms: ["push back", "pushed back", "pushing back", "pushback"] },
  { word: "feasible", partOfSpeech: "adjective", meaning: "possible and practical to do", example: "Is it feasible to finish this before the holiday?", topic: "negotiation", forms: ["feasible", "feasibility"] },
  { word: "constructive", partOfSpeech: "adjective", meaning: "helpful and intended to improve something", example: "Thanks for the constructive feedback on my design.", topic: "collaboration", forms: ["constructive", "constructively"] },
  { word: "touch base", partOfSpeech: "idiom", meaning: "to briefly talk to someone to share updates", example: "Let's touch base after the client call.", topic: "collaboration", forms: ["touch base", "touched base", "touching base"] },
  { word: "wrap up", partOfSpeech: "phrasal verb", meaning: "to finish a meeting or task", example: "Let's wrap up with next steps.", topic: "meetings", forms: ["wrap up", "wraps up", "wrapped up", "wrapping up", "wrap-up"] },
];

export const VOCABULARY_TOPICS = ["meetings", "projects", "email", "collaboration", "negotiation"] as const;

export function findVocabulary(query: string): VocabularyEntry | undefined {
  const q = query.trim().toLowerCase();
  if (!q) return undefined;
  return VOCABULARY.find((entry) => entry.word === q || entry.forms.includes(q));
}

export function vocabularyByTopic(topic: string): VocabularyEntry[] {
  const t = topic.trim().toLowerCase();
  return VOCABULARY.filter((entry) => entry.topic === t);
}

/** Deterministic multiple-choice meaning quiz for a word. */
export function buildVocabularyQuiz(word: string): { word: string; options: string[]; answer: string } | null {
  const index = VOCABULARY.findIndex((entry) => entry.word === word);
  if (index < 0) return null;
  const answer = VOCABULARY[index].meaning;
  const distractors = [7, 13, 19].map((step) => VOCABULARY[(index + step) % VOCABULARY.length].meaning);
  const options = [...distractors];
  options.splice(index % 4, 0, answer);
  return { word, options, answer };
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Checks only whether a practice sentence contains a form of the word and is a
 * reasonable length. It cannot tell whether the word is used correctly.
 */
export function checkVocabularyUsage(word: string, sentence: string): { containsWord: boolean; wordCount: number; matchedForm?: string } {
  const entry = findVocabulary(word);
  const words = sentence.trim().split(/\s+/).filter(Boolean);
  if (!entry) return { containsWord: false, wordCount: words.length };
  const forms = [...entry.forms].sort((a, b) => b.length - a.length);
  for (const form of forms) {
    const pattern = new RegExp(`(^|[^a-z])${escapeRegExp(form).replace(/[- ]/g, "[- ]?")}($|[^a-z])`, "i");
    if (pattern.test(sentence)) return { containsWord: true, wordCount: words.length, matchedForm: form };
  }
  return { containsWord: false, wordCount: words.length };
}

/* ------------------------------------------------------------------ */
/* Workplace scenarios (fixed, turn-by-turn)                           */
/* ------------------------------------------------------------------ */

export type ScenarioTurn = { prompt: string; tips: string[] };

export type Scenario = {
  id: string;
  title: string;
  setting: string;
  yourRole: string;
  goal: string;
  turns: ScenarioTurn[];
};

export const SCENARIOS: Scenario[] = [
  {
    id: "daily-standup",
    title: "Daily stand-up update",
    setting: "A 15-minute team stand-up with your scrum master.",
    yourRole: "Developer giving your update",
    goal: "Give a short, clear update: yesterday, today, blockers.",
    turns: [
      { prompt: "Good morning! Let's start with you. What did you work on yesterday?", tips: ["Use the past simple: 'I finished…', 'I fixed…'.", "Keep it to two or three points."] },
      { prompt: "Thanks. What are you planning to work on today?", tips: ["Use 'I'm going to…' or 'I'll…'.", "Mention one main goal first."] },
      { prompt: "Do you have any blockers or anything you need from the team?", tips: ["Name the blocker and who can help: 'I'm blocked on X; could Priya help with Y?'", "If nothing, say 'No blockers right now.'"] },
      { prompt: "Okay. Can you take the bug report that came in from QA this morning?", tips: ["Accept clearly, or explain your capacity politely.", "Ask a clarifying question if needed: 'Which ticket is it?'"] },
    ],
  },
  {
    id: "deadline-extension",
    title: "Asking your manager for more time",
    setting: "A one-to-one call with your manager.",
    yourRole: "Team member who needs a deadline extension",
    goal: "Explain the situation honestly, propose a new date, and offer options.",
    turns: [
      { prompt: "Hi! You wanted to talk about the reporting feature?", tips: ["Get to the point: 'Yes, I wanted to give you an update on the timeline.'"] },
      { prompt: "Okay. What's the current status?", tips: ["Say what is done, then what remains.", "Use numbers when you can: 'About 70% is complete.'"] },
      { prompt: "Hmm. Why is it taking longer than we planned?", tips: ["Give the reason without blaming people.", "'The data migration turned out to be more complex than we estimated.'"] },
      { prompt: "When do you think you can deliver it?", tips: ["Propose a specific date.", "Offer an option: 'I could deliver the core part by Friday and the rest next Wednesday.'"] },
      { prompt: "Alright. Is there anything you need from me?", tips: ["Ask for concrete support or say no clearly.", "Close politely: 'Thanks for understanding.'"] },
    ],
  },
  {
    id: "client-status",
    title: "Client status call",
    setting: "A weekly video call with an external client.",
    yourRole: "Project lead presenting progress",
    goal: "Report progress, handle a concern, and agree on next steps.",
    turns: [
      { prompt: "Hello, thanks for joining. Can you give us a quick update on the project?", tips: ["Start with the headline: 'We're on track for the March release.'", "Then give two or three highlights."] },
      { prompt: "We noticed the search page was slow in the demo. What happened there?", tips: ["Acknowledge the concern first: 'Thanks for flagging that.'", "Explain briefly and say what you are doing about it."] },
      { prompt: "Will that affect the launch date?", tips: ["Be honest about uncertainty: 'We don't expect it to, but I'll confirm by Thursday.'"] },
      { prompt: "Okay. What do you need from our side this week?", tips: ["Make clear requests with dates: 'We need the final content by Wednesday.'"] },
      { prompt: "Great. Anything else before we close?", tips: ["Summarize the action items and owners.", "Thank them for their time."] },
    ],
  },
  {
    id: "peer-feedback",
    title: "Giving feedback to a colleague",
    setting: "A private chat with a teammate after a code review.",
    yourRole: "Senior colleague giving feedback",
    goal: "Give specific, kind, and useful feedback.",
    turns: [
      { prompt: "Hey, you said you had some thoughts on my pull request?", tips: ["Open positively and specifically: 'Yes — the new tests are really thorough.'"] },
      { prompt: "Thanks! So what would you change?", tips: ["Describe the behaviour, not the person: 'The function is doing three things…'", "Suggest, don't command: 'What do you think about splitting it?'"] },
      { prompt: "Hmm, I'm not sure. Splitting it would take more time.", tips: ["Acknowledge their view: 'That's fair.'", "Explain the benefit or offer a compromise."] },
      { prompt: "Okay, that makes sense. Anything else?", tips: ["Keep it short; one or two points is enough.", "End with encouragement or an offer to help."] },
    ],
  },
  {
    id: "interview-intro",
    title: "Job interview introduction",
    setting: "The first five minutes of a technical interview.",
    yourRole: "Candidate",
    goal: "Introduce yourself clearly and connect your experience to the role.",
    turns: [
      { prompt: "Thanks for coming in. Could you tell me a little about yourself?", tips: ["Use present → past → future: current role, key experience, why this role.", "Aim for about one minute."] },
      { prompt: "What's a project you're especially proud of?", tips: ["Use STAR: Situation, Task, Action, Result.", "Say 'I' for your own actions, not only 'we'."] },
      { prompt: "What was the biggest challenge in that project?", tips: ["Be honest; focus on what you did and learned."] },
      { prompt: "Why are you interested in this position?", tips: ["Connect your skills to the role.", "Show you know something specific about the team or product."] },
      { prompt: "Do you have any questions for us?", tips: ["Always prepare one or two: 'How does the team measure success in the first six months?'"] },
    ],
  },
];

export function findScenario(id: string): Scenario | undefined {
  return SCENARIOS.find((scenario) => scenario.id === id);
}

export const SELF_REVIEW_CHECKLIST = [
  "Did I answer the actual question first?",
  "Did I use clear, short sentences?",
  "Did I include a specific detail (a date, number, or name)?",
  "Did I sound polite but direct?",
  "Would I say anything differently next time?",
];

/* ------------------------------------------------------------------ */
/* Conversation prompts, pronunciation drills, fluency topics          */
/* ------------------------------------------------------------------ */

export const CONVERSATION_PROMPTS = [
  "Let's warm up. Tell me about your role and what a typical day looks like.",
  "What is one thing you worked on this week that went well?",
  "What is one challenge at work right now, and how are you handling it?",
  "Describe a tool or technology you use often. Why do you like or dislike it?",
  "Tell me about a time you had to explain something technical to a non-technical person.",
  "If you could change one thing about how your team works, what would it be?",
  "What is a skill you want to improve this year, and why?",
  "Summarize this practice session in two or three sentences.",
];

export type PronunciationDrill = {
  id: string;
  title: string;
  focus: string;
  steps: string[];
  phrases: string[];
  detect?: RegExp;
};

export const PRONUNCIATION_DRILLS: PronunciationDrill[] = [
  {
    id: "th",
    title: "'th' sounds (think / this)",
    focus: "Voiceless /θ/ in think and voiced /ð/ in this.",
    steps: [
      "Place the tip of your tongue lightly between or just behind your teeth.",
      "For 'think', blow air without voice. For 'this', add voice (feel a buzz).",
      "Many speakers use /t/ or /d/ instead and are still clearly understood; practise this only if listeners misunderstand you.",
    ],
    phrases: ["I think this is the third thing.", "Thanks for the thorough update.", "Both of them gathered the data."],
    detect: /th/i,
  },
  {
    id: "v-w",
    title: "/v/ and /w/ (very / well)",
    focus: "Keeping v and w distinct.",
    steps: [
      "For /v/, touch your top teeth to your lower lip and add voice.",
      "For /w/, round your lips without touching your teeth.",
      "Say pairs slowly: vest / west, vine / wine, very / weary.",
    ],
    phrases: ["We have very well-written reviews.", "The vendor will verify the work.", "Wednesday's video was very weak."],
    detect: /[vw]/i,
  },
  {
    id: "ed-endings",
    title: "-ed endings (/t/, /d/, /ɪd/)",
    focus: "Saying past tense endings clearly.",
    steps: [
      "After voiceless sounds (p, k, s, sh, ch, f), -ed sounds like /t/: worked, fixed.",
      "After voiced sounds, -ed sounds like /d/: planned, deployed.",
      "After t or d, add a syllable /ɪd/: started, needed.",
    ],
    phrases: ["I worked late and fixed the issue.", "We planned and deployed the update.", "She started the test and needed more time."],
    detect: /\b\w+ed\b/i,
  },
  {
    id: "word-stress",
    title: "Word stress in workplace words",
    focus: "Stressing the correct syllable in common long words.",
    steps: [
      "Clap on the stressed syllable while saying the word slowly.",
      "Examples: deVELopment, PRIority, deVELoper, ANalyze, aNALysis, deTERmine.",
      "Then say the word naturally at normal speed.",
    ],
    phrases: ["The development team will analyze the analysis.", "Our priority is the developer experience.", "Let's determine the schedule."],
  },
  {
    id: "linking",
    title: "Linking and rhythm",
    focus: "Joining words smoothly so speech sounds natural.",
    steps: [
      "Link a final consonant to a following vowel: 'pick it up' → 'pi-ki-tup'.",
      "Stress content words (nouns, main verbs) and say small words more lightly.",
      "Read the phrase three times, a little faster each time.",
    ],
    phrases: ["Can I ask a quick question?", "Let's look at it again.", "I'll send it over in an hour."],
  },
];

export const FLUENCY_TOPICS = [
  "Describe your current project to someone who has never heard of it.",
  "Explain how you prepare for an important meeting.",
  "Talk about a mistake you made at work and what you learned.",
  "Describe your ideal working day.",
  "Explain the pros and cons of working from home.",
  "Talk about a technology trend that interests you.",
  "Describe a colleague you admire and why.",
  "Explain how you would onboard a new team member.",
];

/** Counts words and, if a duration is given, words per minute. Purely arithmetic. */
export function measureFluencyText(text: string, seconds: number): { words: number; wpm: number | null } {
  const words = text.trim().split(/\s+/).filter((w) => /[a-z0-9]/i.test(w)).length;
  const wpm = seconds >= 5 ? Math.round((words / seconds) * 60) : null;
  return { words, wpm };
}

/* ------------------------------------------------------------------ */
/* Business writing helpers                                            */
/* ------------------------------------------------------------------ */

export const BUSINESS_PHRASES: Section[] = [
  { heading: "Asking for an update", items: ["Could you share a quick update on…?", "Just checking in on the status of…", "Is there anything I can do to help move this forward?"] },
  { heading: "Disagreeing politely", items: ["I see your point, but I'm concerned that…", "Could we look at another option?", "I'm not sure that will work because…"] },
  { heading: "Delays and apologies", items: ["Sorry for the delay in getting back to you.", "Unfortunately, X will take longer than expected.", "The new expected date is…, and I'll keep you posted."] },
  { heading: "Clarifying", items: ["Just to make sure I understand, you mean…?", "Could you give me an example?", "When you say X, do you mean…?"] },
  { heading: "Closing", items: ["Please let me know if you have any questions.", "Thanks again for your help.", "Looking forward to hearing from you."] },
];

export function analyzeMessageText(text: string): { words: number; sentences: number; longestSentence: number; averageSentence: number } {
  const sentences = text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => /[a-z0-9]/i.test(s));
  const counts = sentences.map((s) => s.split(/\s+/).filter(Boolean).length);
  const words = counts.reduce((a, b) => a + b, 0);
  return {
    words,
    sentences: sentences.length,
    longestSentence: counts.length ? Math.max(...counts) : 0,
    averageSentence: counts.length ? Math.round((words / counts.length) * 10) / 10 : 0,
  };
}

/* ------------------------------------------------------------------ */
/* Built-in responder used by the API route                            */
/* ------------------------------------------------------------------ */

export type CoachTask = "conversation" | "roleplay" | "grammar" | "vocabulary" | "pronunciation" | "meeting" | "business";

export type BuiltInRequest = {
  task: CoachTask;
  input: string;
  turn?: number;
  scenarioId?: string;
};

const PREDEFINED = "Predefined guidance from the built-in practice set. Your answer was not assessed by AI.";

export function builtInRespond(request: BuiltInRequest): BuiltInResult {
  const input = request.input.trim();
  switch (request.task) {
    case "conversation": {
      const turn = Math.max(0, request.turn ?? 0);
      const done = turn >= CONVERSATION_PROMPTS.length;
      return {
        source: "builtin",
        title: done ? "Practice set complete" : `Prompt ${turn + 1} of ${CONVERSATION_PROMPTS.length}`,
        sections: done
          ? [{ heading: "Self-review", items: SELF_REVIEW_CHECKLIST }]
          : [{ heading: "Coach", items: [CONVERSATION_PROMPTS[turn]] }],
        notice: `${PREDEFINED} The prompts follow a fixed order.`,
        next: { turn: done ? turn : turn + 1, done },
      };
    }
    case "roleplay": {
      const scenario = findScenario(request.scenarioId ?? "");
      if (!scenario) {
        return {
          source: "builtin",
          title: "Choose a scenario",
          sections: [{ heading: "Available scenarios", items: SCENARIOS.map((s) => s.title) }],
          notice: PREDEFINED,
        };
      }
      const turn = Math.max(0, request.turn ?? 0);
      const done = turn >= scenario.turns.length;
      if (done) {
        return {
          source: "builtin",
          title: `${scenario.title}: complete`,
          sections: [
            { heading: "Goal", items: [scenario.goal] },
            { heading: "Self-review", items: SELF_REVIEW_CHECKLIST },
          ],
          notice: `${PREDEFINED} This scenario uses fixed lines and does not react to what you said.`,
          next: { turn, done: true },
        };
      }
      const step = scenario.turns[turn];
      return {
        source: "builtin",
        title: `${scenario.title} — turn ${turn + 1} of ${scenario.turns.length}`,
        sections: [
          { heading: "Other person", items: [step.prompt] },
          { heading: "Tips for your reply", items: step.tips },
        ],
        notice: `${PREDEFINED} This scenario uses fixed lines and does not react to what you said.`,
        next: { turn: turn + 1, done: false },
      };
    }
    case "grammar": {
      const findings = checkSentence(input);
      const errors = findings.filter((f) => f.kind === "error");
      const style = findings.filter((f) => f.kind === "style");
      const sections: Section[] = [];
      if (errors.length) {
        sections.push({ heading: "Pattern matches", items: errors.map((f) => `"${f.found}" → "${f.suggestion}". ${f.explanation}`) });
      }
      if (style.length) {
        sections.push({ heading: "Clarity notes (not errors)", items: style.map((f) => `"${f.found}" → ${f.suggestion}. ${f.explanation}`) });
      }
      if (!findings.length) {
        sections.push({
          heading: "No rule matched",
          items: [
            `None of the ${PATTERN_RULE_COUNT} built-in patterns matched. This does not mean the text is correct — the built-in checker only recognizes a small set of common mistakes.`,
            "Try the grammar lessons, or choose AI provider for a full review if one is configured.",
          ],
        });
      }
      return {
        source: "builtin",
        title: findings.length ? `${findings.length} pattern match${findings.length === 1 ? "" : "es"}` : "Built-in check",
        sections,
        notice: "Rule-based pattern check. It can miss mistakes and cannot judge meaning, tone, or context.",
      };
    }
    case "vocabulary": {
      const entry = findVocabulary(input);
      if (entry) {
        const related = vocabularyByTopic(entry.topic).filter((e) => e.word !== entry.word).map((e) => e.word);
        return {
          source: "builtin",
          title: `${entry.word} (${entry.partOfSpeech})`,
          sections: [
            { heading: "Meaning", items: [entry.meaning] },
            { heading: "Example", items: [entry.example] },
            { heading: `Related ${entry.topic} words`, items: related },
          ],
          notice: "From the offline vocabulary catalog.",
        };
      }
      const topicWords = vocabularyByTopic(input);
      if (topicWords.length) {
        return {
          source: "builtin",
          title: `Topic: ${input.toLowerCase()}`,
          sections: [{ heading: "Words", items: topicWords.map((e) => `${e.word} — ${e.meaning}`) }],
          notice: "From the offline vocabulary catalog.",
        };
      }
      return {
        source: "builtin",
        title: "Not in the offline catalog",
        sections: [
          { heading: "Catalog topics", items: [...VOCABULARY_TOPICS] },
          { heading: "Catalog words", items: VOCABULARY.map((e) => e.word) },
        ],
        notice: `The offline catalog has ${VOCABULARY.length} workplace words. Use AI provider for other words.`,
      };
    }
    case "pronunciation": {
      const matching = PRONUNCIATION_DRILLS.filter((d) => d.detect && d.detect.test(input));
      const drills = matching.length ? matching : PRONUNCIATION_DRILLS.slice(0, 2);
      return {
        source: "builtin",
        title: "Practice drills",
        sections: drills.map((d) => ({ heading: d.title, items: [...d.steps, ...d.phrases.map((p) => `Say: "${p}"`)] })),
        notice:
          "General practice instructions selected from the letters in your text. No audio was analysed, and your pronunciation or accent was not assessed. All accents are valid; the goal is being easily understood.",
      };
    }
    case "meeting": {
      return {
        source: "builtin",
        title: "Meeting analysis needs an AI provider",
        sections: [
          { heading: "Self-review checklist", items: ["Did I state my main point in the first sentence?", "Did I ask at least one clarifying question?", "Did I confirm action items, owners, and dates?", "Did I interrupt, or let others finish?", "Did I summarize decisions before the meeting ended?"] },
        ],
        notice: "Built-in mode does not analyse transcripts. Nothing in your text was evaluated.",
      };
    }
    case "business": {
      const stats = analyzeMessageText(input);
      const findings = checkSentence(input);
      const sections: Section[] = [
        {
          heading: "Measured from your text",
          items: [
            `${stats.words} words in ${stats.sentences} sentence${stats.sentences === 1 ? "" : "s"}.`,
            `Longest sentence: ${stats.longestSentence} words; average ${stats.averageSentence}.`,
            stats.longestSentence > 30 ? "Your longest sentence is over 30 words; consider splitting it." : "Sentence length looks manageable.",
          ],
        },
      ];
      if (findings.length) {
        sections.push({ heading: "Pattern matches", items: findings.map((f) => `"${f.found}" → "${f.suggestion}"`) });
      }
      sections.push(...BUSINESS_PHRASES);
      return {
        source: "builtin",
        title: "Built-in message check",
        sections,
        notice: "Counts and pattern matches only. The built-in mode does not rewrite your message or judge tone.",
      };
    }
  }
}
