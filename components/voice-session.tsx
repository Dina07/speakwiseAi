"use client";

import { Mic, MicOff, RotateCcw, Send, Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { CONVERSATION_PROMPTS, SCENARIOS, findScenario } from "@/lib/practice";
import { postCoach, resultToText, type CoachResult, type Engine, type ProviderStatus } from "./coach-client";
import type { Preferences } from "./speakwise-app";
import { speak, useDictation } from "./speech";
import { ResultView } from "./workbench";

/* ---------- Session ---------- */

type Message =
  | { id: number; role: "user"; text: string }
  | { id: number; role: "coach"; result: CoachResult }
  | { id: number; role: "opening"; text: string };

type NewMessage = Message extends infer M ? (M extends Message ? Omit<M, "id"> : never) : never;
type HistoryItem = { role: "user" | "assistant"; content: string };

let messageId = 0;

export function VoiceSession({
  mode,
  engine,
  prefs,
  status,
}: {
  mode: "conversation" | "roleplay";
  engine: Engine;
  prefs: Preferences;
  status: ProviderStatus | null;
}) {
  const [scenarioId, setScenarioId] = useState(SCENARIOS[0].id);
  const [started, setStarted] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [turn, setTurn] = useState(0);
  const [done, setDone] = useState(false);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [voiceOn, setVoiceOn] = useState(prefs.speakReplies);
  const chatRef = useRef<HTMLDivElement>(null);
  const dictation = useDictation((text) => setInput((prev) => (prev ? `${prev} ${text}` : text)));

  const usesBuiltIn = engine === "builtin" || (engine === "auto" && status !== null && !status.hasKey);
  const scenario = findScenario(scenarioId)!;

  useEffect(() => {
    chatRef.current?.scrollTo({ top: chatRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  useEffect(() => () => window.speechSynthesis?.cancel(), []);

  const push = (message: NewMessage) =>
    setMessages((prev) => [...prev, { ...message, id: ++messageId } as Message]);

  const say = (text: string) => {
    if (voiceOn) speak(text, prefs.speechRate);
  };

  const reset = () => {
    window.speechSynthesis?.cancel();
    dictation.stop();
    setStarted(false);
    setMessages([]);
    setTurn(0);
    setDone(false);
    setInput("");
    setError(null);
  };

  const begin = async () => {
    setStarted(true);
    setError(null);
    if (usesBuiltIn) {
      await request("", 0, true);
      return;
    }
    const opening = mode === "roleplay" ? scenario.turns[0].prompt : CONVERSATION_PROMPTS[0];
    push({ role: "opening", text: opening });
    say(opening);
  };

  async function request(text: string, nextTurn: number, isFirst = false) {
    setBusy(true);
    setError(null);
    const history = messages.flatMap((m): HistoryItem[] =>
      m.role === "user"
        ? [{ role: "user", content: m.text }]
        : m.role === "opening"
          ? [{ role: "assistant", content: m.text }]
          : m.result.source === "ai"
            ? [{ role: "assistant", content: m.result.text }]
            : [],
    );
    try {
      const result = await postCoach({
        engine,
        task: mode,
        input: text,
        turn: nextTurn,
        scenarioId: mode === "roleplay" ? scenarioId : undefined,
        feedbackStyle: prefs.feedbackStyle,
        history: isFirst ? [] : history,
      });
      push({ role: "coach", result });
      if (result.source === "builtin" && result.next) {
        setTurn(result.next.turn);
        setDone(result.next.done);
        say(result.sections[0]?.items.join(" ") ?? "");
      } else {
        say(resultToText(result));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  const send = async () => {
    const text = input.trim();
    if (!text || busy) return;
    dictation.stop();
    push({ role: "user", text });
    setInput("");
    await request(text, turn);
  };

  return (
    <div className="stack" style={{ gap: 16 }}>
      {mode === "roleplay" && (
        <section className="card stack">
          <label className="field">
            Scenario
            <select value={scenarioId} onChange={(e) => setScenarioId(e.target.value)} disabled={started}>
              {SCENARIOS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
            </select>
          </label>
          <div className="small">
            <div>
              <strong>Setting:</strong> {scenario.setting}
            </div>
            <div>
              <strong>Your role:</strong> {scenario.yourRole}
            </div>
            <div>
              <strong>Goal:</strong> {scenario.goal}
            </div>
          </div>
        </section>
      )}

      <section className="card stack">
        <div className="notice">
          {usesBuiltIn
            ? mode === "roleplay"
              ? "Built-in practice: the other person's lines are fixed and do not react to what you say. Your replies are not assessed."
              : "Built-in practice: you get a fixed sequence of prompts. Your replies are not assessed."
            : "AI provider: your typed or dictated text is sent to the configured AI endpoint. The AI receives text only — it cannot hear your voice or judge your pronunciation."}{" "}
          {dictation.supported && "Browser speech recognition may send your audio to the browser vendor."}
        </div>

        {!started ? (
          <div className="row">
            <button type="button" className="btn primary" onClick={begin}>
              {mode === "roleplay" ? "Start scenario" : "Start conversation"}
            </button>
          </div>
        ) : (
          <>
            <div className="chat" ref={chatRef} aria-live="polite">
              {messages.map((m) =>
                m.role === "user" ? (
                  <div key={m.id} className="bubble user">
                    <div className="meta">You</div>
                    <div className="pre">{m.text}</div>
                  </div>
                ) : m.role === "opening" ? (
                  <div key={m.id} className="bubble">
                    <div className="meta">
                      {mode === "roleplay" ? "Scenario opening" : "Opening prompt"} <span className="tag builtin">Predefined</span>
                    </div>
                    <div className="pre">{m.text}</div>
                  </div>
                ) : (
                  <div key={m.id} className="bubble">
                    <ResultView result={m.result} compact />
                  </div>
                ),
              )}
              {busy && <div className="bubble muted">Thinking…</div>}
            </div>

            {error && (
              <div className="error" role="alert">
                {error}
              </div>
            )}

            {!done && (
              <form
                className="stack"
                onSubmit={(e) => {
                  e.preventDefault();
                  void send();
                }}
              >
                <label className="field">
                  <span className="sr-only">Your reply</span>
                  <textarea
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder={dictation.supported ? "Type your reply, or press Speak to dictate…" : "Type your reply…"}
                    style={{ minHeight: 90 }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        void send();
                      }
                    }}
                  />
                </label>
                <div className="row">
                  {dictation.supported && (
                    <button
                      type="button"
                      className={`btn${dictation.listening ? " recording" : ""}`}
                      onClick={dictation.listening ? dictation.stop : dictation.start}
                      aria-pressed={dictation.listening}
                    >
                      {dictation.listening ? <MicOff size={16} /> : <Mic size={16} />}
                      {dictation.listening ? "Stop listening" : "Speak"}
                    </button>
                  )}
                  <button type="submit" className="btn primary" disabled={busy || !input.trim()}>
                    <Send size={16} /> Send
                  </button>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => {
                      if (voiceOn) window.speechSynthesis?.cancel();
                      setVoiceOn(!voiceOn);
                    }}
                    aria-pressed={voiceOn}
                  >
                    {voiceOn ? <Volume2 size={16} /> : <VolumeX size={16} />}
                    {voiceOn ? "Voice on" : "Voice off"}
                  </button>
                </div>
                {!dictation.supported && <span className="small muted">Speech recognition is not available in this browser; typing works everywhere.</span>}
                {dictation.error && (
                  <span className="small" style={{ color: "var(--danger)" }} role="alert">
                    {dictation.error}
                  </span>
                )}
              </form>
            )}

            <div className="row">
              <button type="button" className="btn" onClick={reset}>
                <RotateCcw size={16} /> Restart
              </button>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
