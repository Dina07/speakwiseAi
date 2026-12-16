"use client";

import { Bot, BookOpen, CheckCircle2, Mic, MicOff, Play, RotateCcw, Square, Volume2, XCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  FLUENCY_TOPICS,
  GRAMMAR_LESSONS,
  PRONUNCIATION_DRILLS,
  VOCABULARY,
  VOCABULARY_TOPICS,
  buildVocabularyQuiz,
  checkVocabularyUsage,
  measureFluencyText,
  type CoachTask,
} from "@/lib/practice";
import { postCoach, type CoachResult, type Engine } from "./coach-client";
import type { Preferences } from "./speakwise-app";
import { speak, useDictation } from "./speech";

type EngineProps = { engine: Engine; prefs: Preferences };

/* ---------- Result display ---------- */

export function ResultView({ result, compact = false }: { result: CoachResult; compact?: boolean }) {
  return (
    <div className="stack" style={{ gap: compact ? 6 : 10 }}>
      <div className="row" style={{ gap: 8 }}>
        {result.source === "ai" ? (
          <span className="tag ai">
            <Bot size={12} aria-hidden="true" /> AI response
          </span>
        ) : (
          <span className="tag builtin">
            <BookOpen size={12} aria-hidden="true" /> Offline practice
          </span>
        )}
        <strong>{result.title}</strong>
      </div>
      {result.source === "ai" ? (
        <div className="pre">{result.text}</div>
      ) : (
        result.sections.map((section) => (
          <div key={section.heading}>
            <div className="small muted" style={{ fontWeight: 600 }}>
              {section.heading}
            </div>
            <ul className="clean">
              {section.items.map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          </div>
        ))
      )}
      <div className="small muted">{result.notice}</div>
    </div>
  );
}

/* ---------- Generic text workbench ---------- */

export function Workbench({
  task,
  engine,
  prefs,
  label,
  placeholder,
  submitLabel = "Check",
  consentText,
  rows,
  initial = "",
}: EngineProps & {
  task: CoachTask;
  label: string;
  placeholder: string;
  submitLabel?: string;
  consentText?: string;
  rows?: number;
  initial?: string;
}) {
  const [input, setInput] = useState(initial);
  const [result, setResult] = useState<CoachResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [consent, setConsent] = useState(false);
  const needsConsent = Boolean(consentText) && engine !== "builtin";

  const submit = async () => {
    if (!input.trim() || busy) return;
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      setResult(await postCoach({ engine, task, input, feedbackStyle: prefs.feedbackStyle }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <label className="field">
        {label}
        <textarea value={input} onChange={(e) => setInput(e.target.value)} placeholder={placeholder} rows={rows} />
      </label>
      {needsConsent && (
        <label className="check small">
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
          <span>{consentText}</span>
        </label>
      )}
      <div className="row">
        <button type="submit" className="btn primary" disabled={busy || !input.trim() || (needsConsent && !consent)}>
          {busy ? "Working…" : submitLabel}
        </button>
        {(input || result) && (
          <button
            type="button"
            className="btn"
            onClick={() => {
              setInput("");
              setResult(null);
              setError(null);
            }}
          >
            Clear
          </button>
        )}
      </div>
      {error && (
        <div className="error" role="alert">
          {error}
        </div>
      )}
      {result && (
        <div className="card" style={{ background: "var(--panel-2)" }} aria-live="polite">
          <ResultView result={result} />
        </div>
      )}
    </form>
  );
}

/* ---------- Grammar Coach ---------- */

export function GrammarCoach({ engine, prefs }: EngineProps) {
  const [lessonId, setLessonId] = useState(GRAMMAR_LESSONS[0].id);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const lesson = GRAMMAR_LESSONS.find((l) => l.id === lessonId)!;
  const answered = lesson.exercises.filter((ex) => answers[ex.id]);
  const correct = answered.filter((ex) => answers[ex.id] === ex.answer);

  return (
    <div className="grid cols-2">
      <section className="card stack">
        <label className="field">
          Lesson
          <select value={lessonId} onChange={(e) => setLessonId(e.target.value)}>
            {GRAMMAR_LESSONS.map((l) => (
              <option key={l.id} value={l.id}>
                {l.title}
              </option>
            ))}
          </select>
        </label>
        <p style={{ margin: 0 }}>{lesson.summary}</p>
        <div>
          <h4>Rules</h4>
          <ul className="clean">
            {lesson.rules.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
          <h4>Examples</h4>
          <ul className="clean" style={{ listStyle: "none", paddingLeft: 0 }}>
            {lesson.examples.map((ex) => (
              <li key={ex.text} className={ex.ok ? "example-ok" : "example-bad"}>
                {ex.text}
                {ex.note && <span className="muted small"> — {ex.note}</span>}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h4>Exercises</h4>
          <div className="stack">
            {lesson.exercises.map((ex) => {
              const chosen = answers[ex.id];
              return (
                <fieldset key={ex.id} style={{ border: 0, padding: 0, margin: 0 }}>
                  <legend style={{ marginBottom: 6 }}>{ex.prompt}</legend>
                  <div className="options">
                    {ex.options.map((opt) => {
                      const state = chosen ? (opt === ex.answer ? " correct" : opt === chosen ? " wrong" : "") : "";
                      return (
                        <button
                          key={opt}
                          type="button"
                          className={`option${state}`}
                          disabled={Boolean(chosen)}
                          aria-pressed={chosen === opt}
                          onClick={() => setAnswers((a) => ({ ...a, [ex.id]: opt }))}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  {chosen && (
                    <p className="small" style={{ margin: "6px 0 0" }} role="status">
                      {chosen === ex.answer ? (
                        <CheckCircle2 size={14} color="var(--ok)" aria-label="Correct" />
                      ) : (
                        <XCircle size={14} color="var(--danger)" aria-label="Incorrect" />
                      )}{" "}
                      {chosen === ex.answer ? "Correct. " : `Answer: ${ex.answer}. `}
                      {ex.explanation}
                    </p>
                  )}
                </fieldset>
              );
            })}
          </div>
          <div className="row" style={{ marginTop: 12 }}>
            <span className="small muted">
              {answered.length ? `${correct.length} of ${answered.length} correct in this lesson (not saved).` : "Choose an answer for each sentence."}
            </span>
            {answered.length > 0 && (
              <button
                type="button"
                className="btn"
                onClick={() =>
                  setAnswers((a) => Object.fromEntries(Object.entries(a).filter(([k]) => !lesson.exercises.some((ex) => ex.id === k))))
                }
              >
                <RotateCcw size={14} /> Try again
              </button>
            )}
          </div>
        </div>
      </section>

      <section className="card">
        <h3>Check your own sentence</h3>
        <p className="small muted" style={{ marginTop: 0 }}>
          Offline practice matches a small set of common mistake patterns and cannot confirm a sentence is correct. The AI coach can
          give a full review.
        </p>
        <Workbench
          task="grammar"
          engine={engine}
          prefs={prefs}
          label="Your sentence or paragraph"
          placeholder="e.g. He don't know when the meeting starts, so I will revert back tomorrow."
        />
      </section>
    </div>
  );
}

/* ---------- Vocabulary Builder ---------- */

export function VocabularyBuilder({ engine, prefs }: EngineProps) {
  const [topic, setTopic] = useState<string>("all");
  const [word, setWord] = useState(VOCABULARY[0].word);
  const [quizChoice, setQuizChoice] = useState<string | null>(null);
  const [sentence, setSentence] = useState("");
  const [usage, setUsage] = useState<ReturnType<typeof checkVocabularyUsage> | null>(null);

  const list = topic === "all" ? VOCABULARY : VOCABULARY.filter((v) => v.topic === topic);
  const entry = VOCABULARY.find((v) => v.word === word)!;
  const quiz = buildVocabularyQuiz(word)!;

  const select = (w: string) => {
    setWord(w);
    setQuizChoice(null);
    setSentence("");
    setUsage(null);
  };

  return (
    <div className="grid cols-2">
      <section className="card stack">
        <label className="field">
          Topic
          <select value={topic} onChange={(e) => setTopic(e.target.value)}>
            <option value="all">All topics ({VOCABULARY.length} words)</option>
            {VOCABULARY_TOPICS.map((t) => (
              <option key={t} value={t}>
                {t[0].toUpperCase() + t.slice(1)}
              </option>
            ))}
          </select>
        </label>
        <div className="word-list" role="group" aria-label="Words">
          {list.map((v) => (
            <button key={v.word} type="button" aria-pressed={v.word === word} onClick={() => select(v.word)}>
              {v.word}
            </button>
          ))}
        </div>

        <div className="card" style={{ background: "var(--panel-2)" }}>
          <h3>
            {entry.word} <span className="tag">{entry.partOfSpeech}</span>
            <button type="button" className="btn" style={{ marginLeft: "auto", padding: "4px 10px" }} onClick={() => speak(entry.word, prefs.speechRate)}>
              <Volume2 size={14} /> Listen
            </button>
          </h3>
          <p style={{ margin: "0 0 6px" }}>{entry.meaning}</p>
          <p className="muted" style={{ margin: 0 }}>
            “{entry.example}”
          </p>
        </div>

        <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
          <legend style={{ fontWeight: 600, marginBottom: 6 }}>Quiz: what does “{quiz.word}” mean?</legend>
          <div className="stack" style={{ gap: 6 }}>
            {quiz.options.map((opt) => {
              const state = quizChoice ? (opt === quiz.answer ? " correct" : opt === quizChoice ? " wrong" : "") : "";
              return (
                <button key={opt} type="button" className={`option${state}`} style={{ textAlign: "left" }} disabled={Boolean(quizChoice)} onClick={() => setQuizChoice(opt)}>
                  {opt}
                </button>
              );
            })}
          </div>
          {quizChoice && (
            <p className="small" role="status" style={{ margin: "6px 0 0" }}>
              {quizChoice === quiz.answer ? "Correct!" : "Not quite — the correct meaning is highlighted."}
            </p>
          )}
        </fieldset>

        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            setUsage(checkVocabularyUsage(word, sentence));
          }}
        >
          <label className="field">
            Write your own sentence using “{entry.word}”
            <input type="text" value={sentence} onChange={(e) => setSentence(e.target.value)} />
          </label>
          <div className="row">
            <button type="submit" className="btn" disabled={!sentence.trim()}>
              Check word use
            </button>
          </div>
          {usage && (
            <p className="small" role="status" style={{ margin: 0 }}>
              {usage.containsWord
                ? `Your sentence contains “${usage.matchedForm}” (${usage.wordCount} words). `
                : `Your sentence does not seem to contain “${entry.word}” or a form of it. `}
              The built-in check only looks for the word; it cannot judge whether the meaning or grammar is right.
            </p>
          )}
        </form>
      </section>

      <section className="card">
        <h3>Look up a word or topic</h3>
        <Workbench
          task="vocabulary"
          engine={engine}
          prefs={prefs}
          label="Word, phrase, topic, or sentence"
          placeholder="e.g. stakeholder, negotiation, or a sentence to improve"
          submitLabel="Explain"
          rows={3}
        />
      </section>
    </div>
  );
}

/* ---------- Pronunciation Lab ---------- */

export function PronunciationLab({ engine, prefs }: EngineProps) {
  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="notice">
        SpeakWise does not assess pronunciation or accents: no audio is analysed. These are practice drills with a model voice from your
        browser. All accents are valid — the aim is being easily understood.
      </div>
      <div className="grid cols-2">
        {PRONUNCIATION_DRILLS.map((drill) => (
          <section key={drill.id} className="card">
            <h3>{drill.title}</h3>
            <p className="small muted" style={{ marginTop: 0 }}>
              {drill.focus}
            </p>
            <ol style={{ paddingLeft: 18, margin: "0 0 10px" }}>
              {drill.steps.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ol>
            <div className="stack" style={{ gap: 6 }}>
              {drill.phrases.map((p) => (
                <div key={p} className="row" style={{ justifyContent: "space-between", flexWrap: "nowrap" }}>
                  <span>{p}</span>
                  <button type="button" className="btn" style={{ padding: "4px 10px", flexShrink: 0 }} onClick={() => speak(p, prefs.speechRate)} aria-label={`Listen: ${p}`}>
                    <Volume2 size={14} /> Listen
                  </button>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
      <section className="card">
        <h3>Get guidance for your own text</h3>
        <p className="small muted" style={{ marginTop: 0 }}>
          Offline practice suggests drills based on the letters in your text. The AI coach gives word-stress and linking tips from the text
          only — it cannot hear you either.
        </p>
        <Workbench
          task="pronunciation"
          engine={engine}
          prefs={prefs}
          label="Text you want to say"
          placeholder="e.g. I think the development team will deliver the third release on Wednesday."
          submitLabel="Get guidance"
          rows={3}
        />
      </section>
    </div>
  );
}

/* ---------- Fluency Training ---------- */

export function FluencyTraining({ listenLang = "en-US" }: { listenLang?: string }) {
  const [topicIndex, setTopicIndex] = useState(0);
  const [duration, setDuration] = useState(60);
  const [elapsed, setElapsed] = useState(0);
  const [running, setRunning] = useState(false);
  const [text, setText] = useState("");
  const [usedDictation, setUsedDictation] = useState(false);
  const startRef = useRef(0);
  const dictation = useDictation((t) => {
    setUsedDictation(true);
    setText((prev) => (prev ? `${prev} ${t}` : t));
  }, listenLang);
  const { stop: stopDictation } = dictation;

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      const seconds = Math.floor((Date.now() - startRef.current) / 1000);
      setElapsed(Math.min(seconds, duration));
      if (seconds >= duration) {
        setRunning(false);
        stopDictation();
      }
    }, 250);
    return () => window.clearInterval(timer);
  }, [running, duration, stopDictation]);

  const start = () => {
    setText("");
    setUsedDictation(false);
    setElapsed(0);
    startRef.current = Date.now();
    setRunning(true);
    if (dictation.supported) dictation.start();
  };

  const stop = () => {
    setRunning(false);
    dictation.stop();
  };

  const stats = measureFluencyText(text, elapsed);
  const remaining = duration - elapsed;

  return (
    <div className="grid cols-2">
      <section className="card stack">
        <h3>Topic</h3>
        <p style={{ margin: 0, fontSize: 17 }}>{FLUENCY_TOPICS[topicIndex]}</p>
        <div className="row">
          <button type="button" className="btn" disabled={running} onClick={() => setTopicIndex((i) => (i + 1) % FLUENCY_TOPICS.length)}>
            Next topic
          </button>
          <label className="row small">
            Time
            <select value={duration} disabled={running} onChange={(e) => setDuration(Number(e.target.value))} style={{ width: "auto" }}>
              <option value={30}>30 seconds</option>
              <option value={60}>1 minute</option>
              <option value={120}>2 minutes</option>
            </select>
          </label>
        </div>
        <div className="timer" aria-live="off">
          {Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, "0")}
        </div>
        <div className="row">
          {!running ? (
            <button type="button" className="btn primary" onClick={start}>
              <Play size={16} /> Start speaking
            </button>
          ) : (
            <button type="button" className="btn recording" onClick={stop}>
              <Square size={16} /> Stop
            </button>
          )}
          {dictation.supported && running && (
            <span className="small muted row" style={{ gap: 4 }}>
              {dictation.listening ? <Mic size={14} /> : <MicOff size={14} />}
              {dictation.listening ? "Listening…" : "Microphone off"}
            </span>
          )}
        </div>
        <p className="small muted" style={{ margin: 0 }}>
          Speak without stopping until the timer ends. Tips: keep going after a mistake, use linking phrases (“another thing is…”,
          “for example…”), and avoid long silences.
        </p>
        {dictation.error && (
          <span className="small" style={{ color: "var(--danger)" }} role="alert">
            {dictation.error}
          </span>
        )}
      </section>

      <section className="card stack">
        <label className="field">
          {dictation.supported ? "What the browser recognized (you can also type)" : "Speech recognition is unavailable — type what you would say"}
          <textarea value={text} onChange={(e) => setText(e.target.value)} />
        </label>
        <div className="grid cols-2">
          <div>
            <div className="small muted">Words</div>
            <div className="stat">{stats.words}</div>
          </div>
          <div>
            <div className="small muted">Words per minute</div>
            <div className="stat">{stats.wpm ?? "—"}</div>
          </div>
        </div>
        <p className="small muted" style={{ margin: 0 }}>
          Calculated from the text above and the {elapsed} seconds timed.{" "}
          {usedDictation
            ? "Speech recognition can miss or add words, so treat this as an estimate."
            : "If you typed, this measures typing, not speaking."}{" "}
          Results are not saved. Many fluent speakers talk at roughly 120–160 words per minute; clarity matters more than speed.
        </p>
      </section>
    </div>
  );
}

/* ---------- Business Communication ---------- */

export function BusinessCommunication({ engine, prefs }: EngineProps) {
  return (
    <section className="card">
      <p className="small muted" style={{ marginTop: 0 }}>
        Offline practice measures sentence length, flags known mistake patterns, and lists useful phrases. The AI coach can rewrite the
        message for you.
      </p>
      <Workbench
        task="business"
        engine={engine}
        prefs={prefs}
        label="Your email, chat message, or update"
        placeholder="Hi team, I am writing to inform that the release is getting delayed because of some issues which we are facing in testing and we will revert back once it is fixed."
        submitLabel="Review message"
        rows={7}
      />
    </section>
  );
}

/* ---------- Meeting Analyzer ---------- */

export function MeetingAnalyzer({ engine, prefs }: EngineProps) {
  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="notice">
        Only paste notes or transcripts you are allowed to share. With the AI coach, the text is sent to Claude — get
        permission before sending confidential meeting content. Offline practice does not analyse transcripts; it shows a self-review
        checklist. Audio upload is not supported.
      </div>
      <section className="card">
        <Workbench
          task="meeting"
          engine={engine}
          prefs={prefs}
          label="Meeting notes or transcript (label speakers, e.g. “Me:”, “Priya:”)"
          placeholder={"Priya: Can we ship on Friday?\nMe: I think we can, but the tests are not finished.\nPriya: Okay, let's decide tomorrow."}
          submitLabel="Analyse"
          rows={10}
          consentText="I have permission to share this content and understand it will be sent to the AI coach (Claude)."
        />
      </section>
    </div>
  );
}
