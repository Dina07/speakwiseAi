"use client";

import { ArrowRight, Keyboard, Loader2, Mic, RotateCcw, Send, Square, Volume2, VolumeX } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { LIVE_TOPICS, findLiveTopic, type LiveCorrection, type LiveLevel } from "@/lib/live-coach";
import { SELF_REVIEW_CHECKLIST } from "@/lib/practice";
import { postCoach, readSetting, writeSetting, type Engine, type ProviderStatus } from "./coach-client";
import type { Preferences } from "./speakwise-app";
import { getRecognitionCtor, listenForTurn, speakAsync, stopSpeaking, type ListenHandle } from "./speech";

type Phase = "idle" | "listening" | "thinking" | "speaking";

type Message =
  | { id: number; role: "user"; text: string }
  | { id: number; role: "coach"; text: string; correction?: LiveCorrection | null; ai: boolean };

const LEVELS: { id: LiveLevel; label: string }[] = [
  { id: "beginner", label: "Beginner" },
  { id: "intermediate", label: "Intermediate" },
  { id: "advanced", label: "Advanced" },
];

let nextId = 0;

export function LiveCoach({
  name,
  engine,
  prefs,
  status,
  onOpenSettings,
}: {
  name: string;
  engine: Engine;
  prefs: Preferences;
  status: ProviderStatus | null;
  onOpenSettings: () => void;
}) {
  const [topicId, setTopicId] = useState("free");
  const [level, setLevel] = useState<LiveLevel>("intermediate");
  const [started, setStarted] = useState(false);
  const [phase, setPhase] = useState<Phase>("idle");
  const [messages, setMessages] = useState<Message[]>([]);
  const [interim, setInterim] = useState("");
  const [hint, setHint] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [typed, setTyped] = useState("");
  const [showTyping, setShowTyping] = useState(false);
  const [voiceOn, setVoiceOn] = useState(prefs.speakReplies);
  const [handsFree, setHandsFree] = useState(true);
  const [micSupported, setMicSupported] = useState(true);
  const [summary, setSummary] = useState<{ text: string; ai: boolean } | null>(null);
  const [summaryBusy, setSummaryBusy] = useState(false);
  const [done, setDone] = useState(false);

  const messagesRef = useRef<Message[]>([]);
  const turnRef = useRef(0);
  const activeRef = useRef(false);
  const listenRef = useRef<ListenHandle | null>(null);
  const handsFreeRef = useRef(handsFree);
  const voiceRef = useRef(voiceOn);
  const chatRef = useRef<HTMLDivElement>(null);

  const aiOn = engine === "ai" || (engine === "auto" && (status?.hasKey ?? false));
  const topic = findLiveTopic(topicId);

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    setMicSupported(getRecognitionCtor() !== null);
    setTopicId(readSetting("liveTopic", LIVE_TOPICS.map((t) => t.id), "free"));
    setLevel(readSetting("liveLevel", ["beginner", "intermediate", "advanced"] as const, "intermediate"));
    /* eslint-enable react-hooks/set-state-in-effect */
    return () => {
      activeRef.current = false;
      listenRef.current?.cancel();
      stopSpeaking();
    };
  }, []);

  useEffect(() => {
    handsFreeRef.current = handsFree;
    voiceRef.current = voiceOn;
  }, [handsFree, voiceOn]);

  useEffect(() => {
    chatRef.current?.scrollTo({ top: chatRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, interim, phase]);

  const push = (message: Message extends infer M ? (M extends Message ? Omit<M, "id"> : never) : never) => {
    const full = { ...message, id: ++nextId } as Message;
    messagesRef.current = [...messagesRef.current, full];
    setMessages(messagesRef.current);
  };

  const history = () =>
    messagesRef.current.map((m) => ({ role: m.role === "user" ? ("user" as const) : ("assistant" as const), content: m.text }));

  const listen = useCallback(() => {
    if (!activeRef.current) return;
    if (!getRecognitionCtor()) {
      setPhase("idle");
      setShowTyping(true);
      return;
    }
    stopSpeaking();
    setHint(null);
    setError(null);
    setInterim("");
    setPhase("listening");
    listenRef.current = listenForTurn({
      lang: prefs.listenLang,
      silenceMs: prefs.pauseMs,
      onInterim: setInterim,
      onDone: (text) => {
        listenRef.current = null;
        setInterim("");
        if (!activeRef.current) return;
        if (text) {
          push({ role: "user", text });
          void coachTurn(text);
        } else {
          setPhase("idle");
          setHint("I didn't catch that. Tap the microphone and speak, or type your answer.");
        }
      },
      onError: (message) => {
        listenRef.current = null;
        setPhase("idle");
        setError(message);
        setShowTyping(true);
      },
    });
    if (!listenRef.current) setPhase("idle");
    // coachTurn is stable for the purposes of this callback (it reads refs).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefs.listenLang, prefs.pauseMs]);

  async function coachTurn(text: string) {
    setPhase("thinking");
    setError(null);
    try {
      const result = await postCoach({
        engine,
        task: "live",
        input: text,
        topicId,
        level,
        name,
        feedbackStyle: prefs.feedbackStyle,
        turn: turnRef.current,
        // The learner's newest message was already added to the transcript; it is sent as `input`.
        history: text ? history().slice(0, -1) : history(),
      });
      if (!activeRef.current) return;
      let reply: string;
      if (result.source === "builtin") {
        reply = result.sections[0]?.items.join(" ") ?? "";
        turnRef.current = result.next?.turn ?? turnRef.current + 1;
        if (result.next?.done) {
          setDone(true);
          setSummary({ text: SELF_REVIEW_CHECKLIST.map((s) => `- ${s}`).join("\n"), ai: false });
          activeRef.current = false;
          setPhase("idle");
          return;
        }
        push({ role: "coach", text: reply, ai: false });
      } else {
        reply = result.text;
        push({ role: "coach", text: reply, correction: result.correction ?? null, ai: true });
      }
      if (voiceRef.current) {
        setPhase("speaking");
        await speakAsync(reply, prefs.speechRate);
      }
      if (!activeRef.current) return;
      if (handsFreeRef.current && getRecognitionCtor()) listen();
      else setPhase("idle");
    } catch (e) {
      if (!activeRef.current) return;
      setPhase("idle");
      setError(e instanceof Error ? e.message : "Something went wrong.");
    }
  }

  const start = () => {
    writeSetting("liveTopic", topicId);
    writeSetting("liveLevel", level);
    messagesRef.current = [];
    setMessages([]);
    turnRef.current = 0;
    activeRef.current = true;
    setSummary(null);
    setDone(false);
    setStarted(true);
    void coachTurn("");
  };

  const micPressed = () => {
    if (phase === "listening") listenRef.current?.finish();
    else if (phase === "speaking") {
      stopSpeaking();
      if (!handsFreeRef.current) listen();
    } else if (phase === "idle") {
      activeRef.current = true;
      listen();
    }
  };

  const sendTyped = () => {
    const text = typed.trim();
    if (!text || phase === "thinking") return;
    listenRef.current?.cancel();
    listenRef.current = null;
    stopSpeaking();
    activeRef.current = true;
    setTyped("");
    push({ role: "user", text });
    void coachTurn(text);
  };

  const end = async () => {
    activeRef.current = false;
    listenRef.current?.cancel();
    listenRef.current = null;
    stopSpeaking();
    setPhase("idle");
    setInterim("");
    setDone(true);
    if (!aiOn) {
      setSummary({ text: SELF_REVIEW_CHECKLIST.map((s) => `- ${s}`).join("\n"), ai: false });
      return;
    }
    if (!messagesRef.current.some((m) => m.role === "user")) {
      setSummary({ text: "You ended the session before answering, so there is nothing to summarise yet.", ai: false });
      return;
    }
    setSummaryBusy(true);
    try {
      const result = await postCoach({ engine, task: "live-summary", input: "", name, history: history() });
      setSummary({ text: result.source === "ai" ? result.text : "", ai: true });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not create the summary.");
    } finally {
      setSummaryBusy(false);
    }
  };

  const reset = () => {
    activeRef.current = false;
    listenRef.current?.cancel();
    stopSpeaking();
    setStarted(false);
    setMessages([]);
    messagesRef.current = [];
    setSummary(null);
    setDone(false);
    setPhase("idle");
    setError(null);
    setHint(null);
  };

  /* ---------- Setup screen ---------- */

  if (!started) {
    return (
      <div className="stack" style={{ gap: 18 }}>
        <section className="hero">
          <h3>Hi {name}! What would you like to talk about?</h3>
          <p>
            Press start and just speak. Your coach listens, replies out loud, corrects one thing at a time, and asks you to try again.
          </p>
        </section>

        <div className="topic-grid" role="radiogroup" aria-label="Topic">
          {LIVE_TOPICS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="radio"
              aria-checked={topicId === t.id}
              className="topic"
              onClick={() => setTopicId(t.id)}
            >
              <strong>{t.label}</strong>
              <span>{t.blurb}</span>
            </button>
          ))}
        </div>

        <div className="row" style={{ justifyContent: "space-between", gap: 16 }}>
          <div className="segmented" role="radiogroup" aria-label="Level">
            {LEVELS.map((l) => (
              <label key={l.id}>
                <input type="radio" name="level" checked={level === l.id} onChange={() => setLevel(l.id)} />
                {l.label}
              </label>
            ))}
          </div>
          <button type="button" className="btn primary big" onClick={start}>
            <Mic size={20} /> Start talking
          </button>
        </div>

        <CoachStatusLine aiOn={aiOn} status={status} micSupported={micSupported} onOpenSettings={onOpenSettings} />
      </div>
    );
  }

  /* ---------- Session ---------- */

  const phaseText: Record<Phase, string> = {
    idle: micSupported ? "Tap the microphone to answer" : "Type your answer below",
    listening: "Listening… speak now. Tap when you're done, or just pause.",
    thinking: "Your coach is thinking…",
    speaking: "Coach is speaking. Tap to interrupt.",
  };

  return (
    <div className="session">
      <div className="session-bar">
        <div>
          <strong>{topic.label}</strong> <span className="muted small">· {LEVELS.find((l) => l.id === level)?.label}</span>
          {!aiOn && <span className="tag" style={{ marginLeft: 8 }}>Offline practice</span>}
        </div>
        <div className="row" style={{ gap: 6 }}>
          <button type="button" className="btn ghost" onClick={() => setVoiceOn((v) => !v)} aria-pressed={voiceOn} title="Coach voice">
            {voiceOn ? <Volume2 size={16} /> : <VolumeX size={16} />}
            <span className="hide-sm">{voiceOn ? "Voice on" : "Voice off"}</span>
          </button>
          {!done && (
            <button type="button" className="btn" onClick={() => void end()}>
              <Square size={14} /> End & summary
            </button>
          )}
          <button type="button" className="btn ghost" onClick={reset}>
            <RotateCcw size={14} /> <span className="hide-sm">New topic</span>
          </button>
        </div>
      </div>

      <div className="transcript" ref={chatRef} aria-live="polite">
        {messages.map((m) =>
          m.role === "user" ? (
            <div key={m.id} className="bubble user">
              {m.text}
            </div>
          ) : (
            <div key={m.id} className="coach-turn">
              <div className="bubble coach">
                <span>{m.text}</span>
                <button type="button" className="icon-btn" onClick={() => void speakAsync(m.text, prefs.speechRate)} aria-label="Hear this again">
                  <Volume2 size={15} />
                </button>
              </div>
              {m.correction && (
                <div className="correction">
                  <div>
                    <span className="label">You said</span> <s>{m.correction.original}</s>
                  </div>
                  <div>
                    <span className="label ok">Try</span> <strong>{m.correction.better}</strong>
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => void speakAsync(m.correction!.better, prefs.speechRate)}
                      aria-label="Hear the better sentence"
                    >
                      <Volume2 size={14} />
                    </button>
                  </div>
                  {m.correction.why && <div className="muted small">{m.correction.why}</div>}
                </div>
              )}
            </div>
          ),
        )}
        {phase === "listening" && <div className="bubble user live">{interim || "…"}</div>}
        {phase === "thinking" && (
          <div className="bubble coach muted">
            <Loader2 size={16} className="spin" /> thinking…
          </div>
        )}
        {(summary || summaryBusy) && (
          <div className="card summary">
            <h3>{summary?.ai === false && !aiOn ? "Self-review" : "Session summary"}</h3>
            {summaryBusy ? (
              <p className="muted">
                <Loader2 size={16} className="spin" /> Writing your summary…
              </p>
            ) : (
              <div className="pre">{summary?.text}</div>
            )}
            {!summaryBusy && (
              <div className="row" style={{ marginTop: 12 }}>
                <button type="button" className="btn primary" onClick={reset}>
                  Practise again <ArrowRight size={16} />
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {error && (
        <div className="error" role="alert">
          {error}
        </div>
      )}

      {!done && (
        <div className="dock">
          <div className="dock-main">
            {micSupported && (
              <button
                type="button"
                className={`mic-btn ${phase}`}
                onClick={micPressed}
                disabled={phase === "thinking"}
                aria-label={phase === "listening" ? "Finish speaking" : phase === "speaking" ? "Interrupt the coach" : "Start speaking"}
              >
                {phase === "thinking" ? <Loader2 size={34} className="spin" /> : <Mic size={34} />}
              </button>
            )}
            <div className="dock-text">
              <div className="phase" role="status">
                {phaseText[phase]}
              </div>
              {hint && <div className="small muted">{hint}</div>}
              <div className="row small" style={{ gap: 14, marginTop: 6 }}>
                {micSupported && (
                  <label className="check">
                    <input type="checkbox" checked={handsFree} onChange={(e) => setHandsFree(e.target.checked)} />
                    <span>Hands-free</span>
                  </label>
                )}
                <button type="button" className="link-btn" onClick={() => setShowTyping((v) => !v)}>
                  <Keyboard size={14} /> {showTyping ? "Hide keyboard" : "Type instead"}
                </button>
              </div>
            </div>
          </div>
          {showTyping && (
            <form
              className="row"
              style={{ flexWrap: "nowrap" }}
              onSubmit={(e) => {
                e.preventDefault();
                sendTyped();
              }}
            >
              <input type="text" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Type your answer…" aria-label="Type your answer" />
              <button type="submit" className="btn primary" disabled={!typed.trim() || phase === "thinking"} aria-label="Send">
                <Send size={16} />
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}

function CoachStatusLine({
  aiOn,
  status,
  micSupported,
  onOpenSettings,
}: {
  aiOn: boolean;
  status: ProviderStatus | null;
  micSupported: boolean;
  onOpenSettings: () => void;
}) {
  return (
    <div className="status-line">
      {aiOn ? (
        <span>
          <span className="dot on" /> AI coach is on ({status?.model}). What you say is turned into text by your browser and sent to Claude.
        </span>
      ) : (
        <span>
          <span className="dot" /> Offline practice: the coach asks set questions but can&apos;t understand or correct you.{" "}
          <button type="button" className="link-btn" onClick={onOpenSettings}>
            Turn on the AI coach
          </button>
        </span>
      )}
      {!micSupported && <span> Voice input needs Chrome or Edge; you can type instead.</span>}
    </div>
  );
}
