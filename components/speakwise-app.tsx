"use client";

import {
  AudioLines,
  BookOpen,
  Briefcase,
  ClipboardList,
  History,
  LayoutDashboard,
  Menu,
  MessagesSquare,
  Mic,
  Settings as SettingsIcon,
  Sparkles,
  SpellCheck,
  Timer,
  TrendingUp,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useState } from "react";
import {
  CLAUDE_MODELS,
  STATIC_SITE,
  browserStatus,
  clearSettings,
  getBrowserModel,
  readSetting,
  setBrowserKey,
  setBrowserModel,
  writeSetting,
  type Engine,
  type FeedbackStyle,
  type ProviderStatus,
} from "./coach-client";
import { EngineSelect } from "./engine-select";
import { VoiceSession } from "./voice-session";
import {
  BusinessCommunication,
  FluencyTraining,
  GrammarCoach,
  MeetingAnalyzer,
  PronunciationLab,
  VocabularyBuilder,
} from "./workbench";

type PageId =
  | "dashboard"
  | "voice"
  | "pronunciation"
  | "grammar"
  | "vocabulary"
  | "fluency"
  | "business"
  | "meeting"
  | "roleplay"
  | "mistakes"
  | "progress"
  | "plan"
  | "settings";

const PAGES: { id: PageId; label: string; icon: LucideIcon; blurb: string }[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard, blurb: "Your practice home." },
  { id: "voice", label: "AI Voice Trainer", icon: Mic, blurb: "Speak or type a practice conversation." },
  { id: "pronunciation", label: "Pronunciation Lab", icon: AudioLines, blurb: "Drills for clear, easily understood speech." },
  { id: "grammar", label: "Grammar Coach", icon: SpellCheck, blurb: "Lessons, exercises, and a pattern checker." },
  { id: "vocabulary", label: "Vocabulary Builder", icon: BookOpen, blurb: "Workplace words with meanings and practice." },
  { id: "fluency", label: "Fluency Training", icon: Timer, blurb: "Timed speaking on everyday work topics." },
  { id: "business", label: "Business Communication", icon: Briefcase, blurb: "Check and improve workplace messages." },
  { id: "meeting", label: "Meeting Analyzer", icon: Users, blurb: "Review meeting notes or transcripts you are allowed to share." },
  { id: "roleplay", label: "Roleplay Simulator", icon: MessagesSquare, blurb: "Practise named workplace scenarios turn by turn." },
  { id: "mistakes", label: "Mistake History", icon: History, blurb: "Saved mistakes to review." },
  { id: "progress", label: "Progress Analytics", icon: TrendingUp, blurb: "Your practice over time." },
  { id: "plan", label: "Personal Learning Plan", icon: ClipboardList, blurb: "A routine you can follow." },
  { id: "settings", label: "Settings", icon: SettingsIcon, blurb: "Preferences stored in this browser." },
];

const FEEDBACK_STYLES = ["balanced", "gentle", "direct"] as const;
const ENGINE_VALUES = ["auto", "builtin", "ai"] as const;

export type Preferences = {
  feedbackStyle: FeedbackStyle;
  speakReplies: boolean;
  speechRate: number;
};

export function SpeakWiseApp({ displayName }: { displayName: string }) {
  const [page, setPage] = useState<PageId>("dashboard");
  const [menuOpen, setMenuOpen] = useState(false);
  const [engine, setEngine] = useState<Engine>("auto");
  const [status, setStatus] = useState<ProviderStatus | null>(null);
  const [prefs, setPrefs] = useState<Preferences>({ feedbackStyle: "balanced", speakReplies: true, speechRate: 1 });

  useEffect(() => {
    // Browser-only settings are loaded after hydration to avoid a server/client mismatch.
    /* eslint-disable react-hooks/set-state-in-effect */
    setEngine(readSetting("engine", ENGINE_VALUES, "auto"));
    setPrefs({
      feedbackStyle: readSetting("feedbackStyle", FEEDBACK_STYLES, "balanced"),
      speakReplies: readSetting("speakReplies", ["on", "off"] as const, "on") === "on",
      speechRate: Number(readSetting("speechRate", ["0.8", "0.9", "1", "1.1"] as const, "1")),
    });
    if (STATIC_SITE) {
      setStatus(browserStatus());
      return;
    }
    /* eslint-enable react-hooks/set-state-in-effect */
    fetch("/api/coach")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: ProviderStatus | null) => setStatus(data))
      .catch(() => setStatus(null));
  }, []);

  const changeEngine = (value: Engine) => {
    setEngine(value);
    writeSetting("engine", value);
  };

  const updatePrefs = (next: Preferences) => {
    setPrefs(next);
    writeSetting("feedbackStyle", next.feedbackStyle);
    writeSetting("speakReplies", next.speakReplies ? "on" : "off");
    writeSetting("speechRate", String(next.speechRate));
  };

  const current = PAGES.find((p) => p.id === page) ?? PAGES[0];
  const showsEngine = ["voice", "pronunciation", "grammar", "vocabulary", "business", "meeting", "roleplay"].includes(page);
  const go = (id: PageId) => {
    setPage(id);
    setMenuOpen(false);
  };

  return (
    <div className="shell">
      <nav className={`sidebar${menuOpen ? " open" : ""}`} aria-label="Main navigation">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">
            <Sparkles size={20} />
          </div>
          <div>
            <h1>SpeakWise AI</h1>
            <p>Speak Better. Communicate Smarter.</p>
          </div>
          <button
            type="button"
            className="btn menu-toggle"
            style={{ marginLeft: "auto", padding: 6 }}
            onClick={() => setMenuOpen(false)}
            aria-label="Close menu"
          >
            <X size={16} />
          </button>
        </div>
        <ul className="nav">
          {PAGES.map(({ id, label, icon: Icon }) => (
            <li key={id}>
              <button type="button" aria-current={page === id ? "page" : undefined} onClick={() => go(id)}>
                <Icon size={17} aria-hidden="true" />
                {label}
              </button>
            </li>
          ))}
        </ul>
      </nav>

      <main className="main">
        <header className="topbar">
          <div className="row" style={{ alignItems: "flex-start" }}>
            <button
              type="button"
              className="btn menu-toggle"
              onClick={() => setMenuOpen(true)}
              aria-label="Open menu"
              aria-expanded={menuOpen}
            >
              <Menu size={18} />
            </button>
            <div>
              <h2>{current.label}</h2>
              <p>{current.blurb}</p>
            </div>
          </div>
          {showsEngine && <EngineSelect value={engine} onChange={changeEngine} status={status} />}
        </header>

        {page === "dashboard" && <Dashboard displayName={displayName} status={status} onOpen={go} />}
        {page === "voice" && <VoiceSession key={`voice-${engine}`} mode="conversation" engine={engine} prefs={prefs} status={status} />}
        {page === "roleplay" && <VoiceSession key={`roleplay-${engine}`} mode="roleplay" engine={engine} prefs={prefs} status={status} />}
        {page === "pronunciation" && <PronunciationLab engine={engine} prefs={prefs} />}
        {page === "grammar" && <GrammarCoach engine={engine} prefs={prefs} />}
        {page === "vocabulary" && <VocabularyBuilder engine={engine} prefs={prefs} />}
        {page === "fluency" && <FluencyTraining />}
        {page === "business" && <BusinessCommunication engine={engine} prefs={prefs} />}
        {page === "meeting" && <MeetingAnalyzer engine={engine} prefs={prefs} />}
        {page === "mistakes" && (
          <EmptyPage
            icon={History}
            title="No saved mistakes"
            text="Mistake history is not stored yet. Results from the Grammar Coach and other pages are shown once and are not saved anywhere."
          />
        )}
        {page === "progress" && (
          <EmptyPage
            icon={TrendingUp}
            title="No progress data"
            text="Progress analytics are not implemented yet. SpeakWise does not record sessions or scores, so there is nothing to chart — and no numbers are made up."
          />
        )}
        {page === "plan" && <LearningPlan onOpen={go} />}
        {page === "settings" && (
          <SettingsPage
            displayName={displayName}
            prefs={prefs}
            onChange={updatePrefs}
            status={status}
            onKeyChange={() => setStatus(browserStatus())}
          />
        )}
      </main>
    </div>
  );
}

function EmptyPage({ icon: Icon, title, text }: { icon: LucideIcon; title: string; text: string }) {
  return (
    <div className="empty">
      <Icon size={36} aria-hidden="true" />
      <h3 style={{ justifyContent: "center", color: "var(--text)" }}>{title}</h3>
      <p style={{ maxWidth: 520, margin: "0 auto" }}>{text}</p>
    </div>
  );
}

function useSpeechSupport() {
  const [support, setSupport] = useState<{ recognition: boolean; synthesis: boolean } | null>(null);
  useEffect(() => {
    const w = window as unknown as Record<string, unknown>;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSupport({
      recognition: Boolean(w.SpeechRecognition || w.webkitSpeechRecognition),
      synthesis: "speechSynthesis" in window,
    });
  }, []);
  return support;
}

function Dashboard({
  displayName,
  status,
  onOpen,
}: {
  displayName: string;
  status: ProviderStatus | null;
  onOpen: (id: PageId) => void;
}) {
  const speech = useSpeechSupport();
  const quick: PageId[] = ["voice", "grammar", "vocabulary", "roleplay", "pronunciation", "fluency"];
  return (
    <div className="stack" style={{ gap: 18 }}>
      <section className="card">
        <h3>Welcome, {displayName}</h3>
        <p className="muted" style={{ margin: 0 }}>
          Practise speaking, grammar, vocabulary, and workplace conversations. Built-in practice works without any API key;
          an AI provider is optional.
        </p>
      </section>

      <section className="grid cols-3" aria-label="Start practising">
        {quick.map((id) => {
          const p = PAGES.find((x) => x.id === id)!;
          const Icon = p.icon;
          return (
            <button key={id} type="button" className="card" style={{ textAlign: "left", cursor: "pointer" }} onClick={() => onOpen(id)}>
              <h3>
                <Icon size={18} aria-hidden="true" /> {p.label}
              </h3>
              <span className="muted small">{p.blurb}</span>
            </button>
          );
        })}
      </section>

      <section className="grid cols-2">
        <div className="card">
          <h3>Scores and activity</h3>
          <div className="empty">No practice data yet. SpeakWise does not store sessions or calculate scores, so none are shown.</div>
        </div>
        <div className="card">
          <h3>This computer</h3>
          <ul className="clean small">
            <li>
              AI provider:{" "}
              {status
                ? status.hasKey
                  ? `${status.provider}, key configured (${status.model})`
                  : status.local
                    ? `local endpoint ${status.host} (${status.model}), choose “AI provider” to use it`
                    : "not configured — built-in practice is used"
                : "checking…"}
            </li>
            <li>
              Speech recognition:{" "}
              {speech ? (speech.recognition ? "available in this browser (may send audio to the browser vendor)" : "not available — type instead") : "checking…"}
            </li>
            <li>Spoken replies: {speech ? (speech.synthesis ? "available" : "not available") : "checking…"}</li>
          </ul>
        </div>
      </section>
    </div>
  );
}

function LearningPlan({ onOpen }: { onOpen: (id: PageId) => void }) {
  const routine: { day: string; task: string; page: PageId }[] = [
    { day: "Monday", task: "One grammar lesson and its exercises", page: "grammar" },
    { day: "Tuesday", task: "Five vocabulary words: read, quiz, and write a sentence for each", page: "vocabulary" },
    { day: "Wednesday", task: "One roleplay scenario, spoken aloud", page: "roleplay" },
    { day: "Thursday", task: "Two pronunciation drills, 10 minutes", page: "pronunciation" },
    { day: "Friday", task: "One-minute fluency talk, then repeat it and compare word counts", page: "fluency" },
  ];
  return (
    <div className="stack">
      <div className="notice">
        This is a general suggested routine, not a plan personalised from your data — SpeakWise does not track your results yet.
      </div>
      <div className="card">
        <h3>Suggested weekly routine (about 15 minutes a day)</h3>
        <ul className="clean">
          {routine.map((r) => (
            <li key={r.day}>
              <strong>{r.day}:</strong> {r.task}.{" "}
              <button type="button" className="btn" style={{ padding: "2px 10px", fontSize: 13 }} onClick={() => onOpen(r.page)}>
                Open
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function SettingsPage({
  displayName,
  prefs,
  onChange,
  status,
  onKeyChange,
}: {
  displayName: string;
  prefs: Preferences;
  onChange: (prefs: Preferences) => void;
  status: ProviderStatus | null;
  onKeyChange: () => void;
}) {
  const [cleared, setCleared] = useState(false);
  return (
    <div className="grid cols-2">
      <section className="card stack">
        <h3>Preferences</h3>
        <label className="field">
          AI feedback style
          <select value={prefs.feedbackStyle} onChange={(e) => onChange({ ...prefs, feedbackStyle: e.target.value as FeedbackStyle })}>
            <option value="balanced">Balanced</option>
            <option value="gentle">Gentle — fewer corrections, more encouragement</option>
            <option value="direct">Direct — point out every clear mistake</option>
          </select>
          <span className="small muted">Applies to AI provider responses only. Built-in practice is fixed.</span>
        </label>
        <label className="check">
          <input type="checkbox" checked={prefs.speakReplies} onChange={(e) => onChange({ ...prefs, speakReplies: e.target.checked })} />
          <span>Read coach replies aloud (browser speech synthesis)</span>
        </label>
        <label className="field">
          Speaking rate
          <select value={String(prefs.speechRate)} onChange={(e) => onChange({ ...prefs, speechRate: Number(e.target.value) })}>
            <option value="0.8">Slow</option>
            <option value="0.9">A little slow</option>
            <option value="1">Normal</option>
            <option value="1.1">A little fast</option>
          </select>
        </label>
        <div className="row">
          <button
            type="button"
            className="btn danger"
            onClick={() => {
              clearSettings();
              onChange({ feedbackStyle: "balanced", speakReplies: true, speechRate: 1 });
              onKeyChange();
              setCleared(true);
            }}
          >
            {STATIC_SITE ? "Reset preferences and remove saved key" : "Reset saved preferences"}
          </button>
          {cleared && (
            <span className="small muted" role="status">
              {STATIC_SITE ? "Preferences reset and key removed." : "Preferences reset."}
            </span>
          )}
        </div>
        <p className="small muted" style={{ margin: 0 }}>
          Preferences and the practice mode are stored only in this browser&apos;s local storage.
        </p>
      </section>
      {STATIC_SITE ? <BrowserKeyCard status={status} onKeyChange={onKeyChange} /> : (
      <section className="card stack">
        <h3>Configuration (read-only)</h3>
        <ul className="clean small">
          <li>
            Display name: <strong>{displayName}</strong> — set <code>USERNAME</code> in <code>.env.local</code> and restart.
          </li>
          <li>
            AI provider:{" "}
            {status ? `${status.provider} at ${status.host}, model ${status.model}, key ${status.hasKey ? "configured" : "not configured"}` : "unknown"} — for Claude set{" "}
            <code>ANTHROPIC_API_KEY</code>; for other providers set <code>OPENAI_BASE_URL</code>, <code>OPENAI_MODEL</code>, and <code>OPENAI_API_KEY</code> in <code>.env.local</code>.
          </li>
        </ul>
        <h4>Privacy</h4>
        <ul className="clean small muted">
          <li>Built-in practice runs on this computer and sends nothing to an AI service.</li>
          <li>With the AI provider, the text you submit is sent to the configured endpoint.</li>
          <li>Browser speech recognition may send audio to the browser vendor, whichever mode is selected.</li>
          <li>Nothing you type or say is saved by SpeakWise.</li>
        </ul>
      </section>
      )}
    </div>
  );
}

/** Static (GitHub Pages) site only: the user's own Claude key, kept in this browser. */
function BrowserKeyCard({ status, onKeyChange }: { status: ProviderStatus | null; onKeyChange: () => void }) {
  const [key, setKey] = useState("");
  const [model, setModel] = useState(() => (typeof window === "undefined" ? "claude-opus-5-5" : getBrowserModel()));
  const [message, setMessage] = useState<string | null>(null);
  const saved = status?.hasKey ?? false;

  const save = () => {
    const trimmed = key.trim();
    if (!trimmed.startsWith("sk-ant-")) {
      setMessage("That does not look like a Claude API key (they start with sk-ant-).");
      return;
    }
    setBrowserKey(trimmed);
    setKey("");
    setMessage("Key saved in this browser.");
    onKeyChange();
  };

  return (
    <section className="card stack">
      <h3>Claude API key (this browser only)</h3>
      <p className="small" style={{ margin: 0 }}>
        Status: <strong>{saved ? `key saved, using ${status?.model}` : "no key saved — built-in practice only"}</strong>
      </p>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <label className="field">
          {saved ? "Replace key" : "Paste your key"}
          <input type="password" autoComplete="off" spellCheck={false} value={key} onChange={(e) => setKey(e.target.value)} placeholder="sk-ant-..." />
        </label>
        <label className="field">
          Model
          <select
            value={model}
            onChange={(e) => {
              setModel(e.target.value);
              setBrowserModel(e.target.value);
              onKeyChange();
            }}
          >
            {CLAUDE_MODELS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
        </label>
        <div className="row">
          <button type="submit" className="btn primary" disabled={!key.trim()}>
            Save key
          </button>
          {saved && (
            <button
              type="button"
              className="btn danger"
              onClick={() => {
                setBrowserKey("");
                setMessage("Key removed from this browser.");
                onKeyChange();
              }}
            >
              Remove key
            </button>
          )}
          {message && (
            <span className="small muted" role="status">
              {message}
            </span>
          )}
        </div>
      </form>
      <ul className="clean small muted">
        <li>The key is stored only in this browser&apos;s local storage. It is never part of the website or the GitHub repository.</li>
        <li>AI requests go directly from this browser to api.anthropic.com and use your credit.</li>
        <li>Anyone who uses this browser profile could read the key. Do not save it on a shared or public computer; use Remove key when done.</li>
        <li>Set a monthly spend limit in the Claude Console, and delete the key there if you think it was exposed.</li>
        <li>Built-in practice works without a key. Browser speech recognition may send audio to the browser vendor.</li>
      </ul>
    </section>
  );
}
