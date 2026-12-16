"use client";

import { CheckCircle2, ClipboardCopy, Ear, Headphones, Loader2, Mic, RotateCcw, Square, Trash2, TrendingUp, Users } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { ReviewResult } from "@/lib/coach-runner";
import { REVIEW_CONTEXTS, type Segment, type Speaker } from "@/lib/review";
import { postReview, readSetting, writeSetting, type Engine, type ProviderStatus } from "./coach-client";
import type { Preferences } from "./speakwise-app";
import { getRecognitionCtor, startTranscriber, type TranscriberHandle } from "./speech";

type Mode = "me-only" | "room";
type Stage = "setup" | "listening" | "review";

type WakeLockLike = { release: () => Promise<void> };

function clock(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
}

export function ListenReview({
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
  const [stage, setStage] = useState<Stage>("setup");
  const [contextId, setContextId] = useState<string>("meeting");
  const [mode, setMode] = useState<Mode>("me-only");
  const [focus, setFocus] = useState("");
  const [consent, setConsent] = useState(false);
  const [segments, setSegments] = useState<Segment[]>([]);
  const [interim, setInterim] = useState("");
  const [meSpeaking, setMeSpeaking] = useState(false);
  const [startedAt, setStartedAt] = useState(0);
  const [now, setNow] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ReviewResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [supported, setSupported] = useState(true);

  const transcriberRef = useRef<TranscriberHandle | null>(null);
  const meRef = useRef(false);
  const modeRef = useRef<Mode>("me-only");
  const wakeRef = useRef<WakeLockLike | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const segmentsRef = useRef<Segment[]>([]);

  useEffect(() => {
    segmentsRef.current = segments;
  }, [segments]);

  const aiOn = engine === "ai" || (engine === "auto" && (status?.hasKey ?? false));

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    setSupported(getRecognitionCtor() !== null);
    setContextId(readSetting("reviewContext", REVIEW_CONTEXTS.map((c) => c.id), "meeting"));
    setMode(readSetting("reviewMode", ["me-only", "room"] as const, "me-only"));
    /* eslint-enable react-hooks/set-state-in-effect */
    return () => {
      transcriberRef.current?.stop();
      void wakeRef.current?.release().catch(() => undefined);
    };
  }, []);

  useEffect(() => {
    meRef.current = meSpeaking;
  }, [meSpeaking]);

  useEffect(() => {
    if (stage !== "listening") return;
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [stage]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [segments, interim]);

  // Space bar toggles "I'm speaking" in room mode (when not typing in a field).
  useEffect(() => {
    if (stage !== "listening" || mode !== "room") return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (e.code !== "Space" || target?.closest("input, textarea, select, button")) return;
      e.preventDefault();
      setMeSpeaking((v) => !v);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [stage, mode]);

  const start = async () => {
    writeSetting("reviewContext", contextId);
    writeSetting("reviewMode", mode);
    modeRef.current = mode;
    setSegments([]);
    setResult(null);
    setError(null);
    setMeSpeaking(false);
    const handle = startTranscriber({
      lang: prefs.listenLang,
      onInterim: setInterim,
      onFinal: (text, s, e) => {
        const speaker: Speaker = modeRef.current === "me-only" || meRef.current ? "me" : "others";
        setSegments((prev) => [...prev, { speaker, text, start: s, end: e }]);
      },
      onError: (message) => {
        setError(message);
        transcriberRef.current = null;
      },
    });
    if (!handle) {
      setError("Speech recognition is not available in this browser. Please use Chrome or Edge.");
      return;
    }
    transcriberRef.current = handle;
    const t = Date.now();
    setStartedAt(t);
    setNow(t);
    setStage("listening");
    try {
      const nav = navigator as Navigator & { wakeLock?: { request: (type: "screen") => Promise<WakeLockLike> } };
      wakeRef.current = (await nav.wakeLock?.request("screen")) ?? null;
    } catch {
      /* keeping the screen awake is optional */
    }
  };

  const stopListening = () => {
    transcriberRef.current?.stop();
    transcriberRef.current = null;
    void wakeRef.current?.release().catch(() => undefined);
    wakeRef.current = null;
    setInterim("");
  };

  const analyse = async (segs: Segment[]) => {
    setBusy(true);
    setError(null);
    try {
      setResult(await postReview({ engine, name, contextId, focus, segments: segs, feedbackStyle: prefs.feedbackStyle }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "The review could not be created.");
    } finally {
      setBusy(false);
    }
  };

  const stopAndReview = () => {
    stopListening();
    setStage("review");
    // Give the recogniser a moment to deliver the last sentence.
    window.setTimeout(() => {
      const current = segmentsRef.current;
      if (current.length) void analyse(current);
      else setError("Nothing was transcribed. Check that the microphone is allowed and that people were speaking.");
    }, 700);
  };

  const discard = () => {
    stopListening();
    setSegments([]);
    setResult(null);
    setError(null);
    setStage("setup");
  };

  const flip = (index: number) =>
    setSegments((prev) => prev.map((s, i) => (i === index ? { ...s, speaker: s.speaker === "me" ? "others" : "me" } : s)));

  const copyTranscript = async () => {
    const text = segments.map((s) => `${s.speaker === "me" ? "Me" : "Others"}: ${s.text}`).join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Could not copy to the clipboard.");
    }
  };

  /* ---------- Setup ---------- */

  if (stage === "setup") {
    return (
      <div className="stack" style={{ gap: 18 }}>
        <section className="hero">
          <h3>Let SpeakWise listen, then get honest feedback</h3>
          <p>
            Start this before a stand-up, meeting, or call. It writes down what is said until you press Stop, then tells you what you did
            well and exactly where to improve.
          </p>
        </section>

        <div>
          <div className="field-label">What kind of conversation?</div>
          <div className="chip-row" role="radiogroup" aria-label="Conversation type">
            {REVIEW_CONTEXTS.map((c) => (
              <button key={c.id} type="button" role="radio" aria-checked={contextId === c.id} className="chip" onClick={() => setContextId(c.id)}>
                {c.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="field-label">Whose voice will the microphone hear?</div>
          <div className="grid cols-2" role="radiogroup" aria-label="Who is captured">
            <button type="button" role="radio" aria-checked={mode === "me-only"} className="topic" onClick={() => setMode("me-only")}>
              <strong>
                <Headphones size={16} /> Only my voice
              </strong>
              <span>On a call with headphones, or practising alone. Everything heard is treated as you.</span>
            </button>
            <button type="button" role="radio" aria-checked={mode === "room"} className="topic" onClick={() => setMode("room")}>
              <strong>
                <Users size={16} /> Everyone in the room
              </strong>
              <span>Tap &ldquo;I&apos;m speaking&rdquo; (or press Space) while you talk, so feedback is only about your words.</span>
            </button>
          </div>
        </div>

        <label className="field">
          Anything you want feedback on? (optional)
          <input type="text" value={focus} maxLength={300} onChange={(e) => setFocus(e.target.value)} placeholder="e.g. being more concise, sounding confident, answering questions clearly" />
        </label>

        <label className="check consent">
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
          <span>
            {mode === "room"
              ? "The other people know I'm using a speech-to-text tool, and I'm allowed to by my company's rules."
              : "Only my own voice will be captured, and I'm allowed to use a speech-to-text tool here."}{" "}
            <span className="muted">
              Your browser turns speech into text (Chrome sends audio to Google to do this).{aiOn ? " The text is then sent to Claude for the review." : ""} Nothing is
              saved: the transcript disappears when you leave this page.
            </span>
          </span>
        </label>

        <div className="row" style={{ justifyContent: "space-between", gap: 12 }}>
          <div className="status-line">
            {aiOn ? (
              <span>
                <span className="dot on" /> Full AI review is on.
              </span>
            ) : (
              <span>
                <span className="dot" /> Offline: you&apos;ll get measured numbers and basic grammar checks only.{" "}
                <button type="button" className="link-btn" onClick={onOpenSettings}>
                  Turn on the AI coach
                </button>
              </span>
            )}
            {!supported && <span> Listening needs Chrome or Edge.</span>}
          </div>
          <button type="button" className="btn primary big" disabled={!consent || !supported} onClick={() => void start()}>
            <Ear size={20} /> Start listening
          </button>
        </div>
        {error && (
          <div className="error" role="alert">
            {error}
          </div>
        )}
      </div>
    );
  }

  /* ---------- Listening ---------- */

  if (stage === "listening") {
    const myWords = segments.filter((s) => s.speaker === "me").reduce((n, s) => n + s.text.split(/\s+/).filter(Boolean).length, 0);
    return (
      <div className="session">
        <div className="session-bar">
          <div className="row" style={{ gap: 10 }}>
            <span className="rec-dot" aria-hidden="true" />
            <strong>Listening</strong>
            <span className="timer-sm">{clock((now - startedAt) / 1000)}</span>
            <span className="muted small">· your words: {myWords}</span>
          </div>
          <div className="row" style={{ gap: 6 }}>
            <button type="button" className="btn primary" onClick={stopAndReview}>
              <Square size={14} /> Stop &amp; review
            </button>
            <button type="button" className="btn ghost" onClick={discard}>
              <Trash2 size={14} /> <span className="hide-sm">Discard</span>
            </button>
          </div>
        </div>

        {mode === "room" && (
          <button type="button" className={`speaking-toggle${meSpeaking ? " on" : ""}`} aria-pressed={meSpeaking} onClick={() => setMeSpeaking((v) => !v)}>
            <Mic size={22} />
            {meSpeaking ? "I'm speaking — tap when I stop" : "Tap when I start speaking"}
            <span className="small muted hide-sm">(Space)</span>
          </button>
        )}

        <div className="transcript" ref={listRef} aria-live="polite">
          {segments.length === 0 && !interim && (
            <div className="empty">Waiting for speech… Keep this tab open while the conversation happens.</div>
          )}
          {segments.map((s, i) => (
            <SegmentRow key={i} segment={s} startedAt={startedAt} onFlip={() => flip(i)} />
          ))}
          {interim && <div className="seg live">{interim}</div>}
        </div>

        {error && (
          <div className="error" role="alert">
            {error}
          </div>
        )}
        <p className="small muted" style={{ margin: 0 }}>
          Tap the <em>Me / Others</em> label on any line to fix who said it. Speech recognition can mishear words; that&apos;s fine, the review ignores small errors.
        </p>
      </div>
    );
  }

  /* ---------- Review ---------- */

  const stats = result?.stats;
  const a = result?.analysis;
  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h3 style={{ margin: 0 }}>Your review · {REVIEW_CONTEXTS.find((c) => c.id === contextId)?.label}</h3>
        <div className="row" style={{ gap: 6 }}>
          <button type="button" className="btn primary" onClick={() => void start()}>
            <Ear size={16} /> Listen again
          </button>
          <button type="button" className="btn ghost" onClick={discard}>
            <Trash2 size={14} /> Discard
          </button>
        </div>
      </div>

      {busy && (
        <div className="card">
          <Loader2 size={18} className="spin" /> Reviewing {segments.length} lines… this can take 10–30 seconds.
        </div>
      )}
      {error && (
        <div className="error" role="alert">
          {error}
          {segments.length > 0 && (
            <button type="button" className="link-btn" style={{ marginLeft: 8 }} onClick={() => void analyse(segments)}>
              Try again
            </button>
          )}
        </div>
      )}

      {stats && (
        <div className="stat-grid">
          <Stat label="Conversation length" value={clock(stats.totalSeconds)} />
          <Stat label="You spoke for" value={clock(stats.mySpeakingSeconds)} note={`${stats.myTurns} times`} />
          <Stat label="Your words" value={String(stats.myWords)} note={`longest turn ${stats.longestTurnWords}`} />
          <Stat label="Speaking speed" value={stats.myWordsPerMinute ? `${stats.myWordsPerMinute} wpm` : "—"} note="clear speech: ~120–160" />
          {stats.myShareOfWords !== null && <Stat label="Your share of talk" value={`${stats.myShareOfWords}%`} />}
          <Stat
            label="Filler words heard"
            value={String(stats.fillers.reduce((n, f) => n + f.count, 0))}
            note={stats.fillers.slice(0, 3).map((f) => `${f.phrase} ×${f.count}`).join(", ") || "browsers often miss “um”"}
          />
        </div>
      )}

      {a && (
        <>
          {a.summary && <div className="card hero-lite">{a.summary}</div>}
          <div className="grid cols-2">
            <section className="card good">
              <h3>
                <CheckCircle2 size={18} /> What you did well
              </h3>
              {a.did_well.length ? (
                <ul className="feedback">
                  {a.did_well.map((d, i) => (
                    <li key={i}>
                      {d.point}
                      {d.example && <q>{d.example}</q>}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="muted">Nothing specific to highlight.</p>
              )}
            </section>
            <section className="card improve">
              <h3>
                <TrendingUp size={18} /> Where to improve
              </h3>
              {a.improve.length ? (
                <ul className="feedback">
                  {a.improve.map((d, i) => (
                    <li key={i}>
                      {d.point}
                      {d.example && (
                        <div className="small">
                          <span className="label">You said</span> <q>{d.example}</q>
                        </div>
                      )}
                      {d.better && (
                        <div className="small">
                          <span className="label ok">Try</span> <strong>{d.better}</strong>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="muted">No major issues found.</p>
              )}
            </section>
          </div>
          {a.grammar.length > 0 && <GrammarList items={a.grammar} />}
          <div className="grid cols-2">
            {a.phrases.length > 0 && (
              <section className="card">
                <h3>Phrases to use next time</h3>
                <ul className="clean">
                  {a.phrases.map((p, i) => (
                    <li key={i}>{p}</li>
                  ))}
                </ul>
              </section>
            )}
            {a.next_steps.length > 0 && (
              <section className="card">
                <h3>Practise next</h3>
                <ul className="clean">
                  {a.next_steps.map((p, i) => (
                    <li key={i}>{p}</li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        </>
      )}

      {result && !result.ai && (
        <>
          {result.offlineGrammar.length > 0 ? (
            <GrammarList items={result.offlineGrammar} />
          ) : (
            <div className="card muted">The offline checker found none of its known mistake patterns. That doesn&apos;t mean everything was correct.</div>
          )}
          <div className="notice">
            {result.notice}{" "}
            <button type="button" className="link-btn" onClick={onOpenSettings}>
              Add a Claude key
            </button>
          </div>
        </>
      )}
      {result?.ai && <p className="small muted">{result.notice} The review only covers lines marked &ldquo;Me&rdquo;; it can&apos;t judge pronunciation or tone of voice.</p>}

      {segments.length > 0 && (
        <details className="card">
          <summary>
            Transcript ({segments.length} lines) — fix who said what, then re-check
          </summary>
          <div className="transcript" style={{ maxHeight: 420, marginTop: 10 }}>
            {segments.map((s, i) => (
              <SegmentRow key={i} segment={s} startedAt={segments[0].start} onFlip={() => flip(i)} />
            ))}
          </div>
          <div className="row" style={{ marginTop: 10 }}>
            <button type="button" className="btn" disabled={busy} onClick={() => void analyse(segments)}>
              <RotateCcw size={14} /> Review again
            </button>
            <button type="button" className="btn ghost" onClick={() => void copyTranscript()}>
              <ClipboardCopy size={14} /> {copied ? "Copied" : "Copy transcript"}
            </button>
          </div>
        </details>
      )}
    </div>
  );
}

function SegmentRow({ segment, startedAt, onFlip }: { segment: Segment; startedAt: number; onFlip: () => void }) {
  return (
    <div className={`seg ${segment.speaker}`}>
      <button type="button" className={`who ${segment.speaker}`} onClick={onFlip} title="Tap to change who said this">
        {segment.speaker === "me" ? "Me" : "Others"}
      </button>
      <span className="when">{clock((segment.start - startedAt) / 1000)}</span>
      <span>{segment.text}</span>
    </div>
  );
}

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="stat-card">
      <div className="small muted">{label}</div>
      <div className="stat">{value}</div>
      {note && <div className="small muted">{note}</div>}
    </div>
  );
}

function GrammarList({ items }: { items: { said: string; better: string; why: string }[] }) {
  return (
    <section className="card">
      <h3>Grammar and word choice</h3>
      <ul className="feedback">
        {items.map((g, i) => (
          <li key={i} className="correction" style={{ maxWidth: "none" }}>
            <div>
              <span className="label">You said</span> <s>{g.said}</s>
            </div>
            <div>
              <span className="label ok">Better</span> <strong>{g.better}</strong>
            </div>
            {g.why && <div className="muted small">{g.why}</div>}
          </li>
        ))}
      </ul>
    </section>
  );
}
