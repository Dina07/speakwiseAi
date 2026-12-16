"use client";

import {
  AudioLines,
  BookOpen,
  Briefcase,
  Ear,
  Menu,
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
  getBrowserKey,
  getBrowserModel,
  readSetting,
  setBrowserKey,
  setBrowserModel,
  setServerHasKey,
  writeSetting,
  type Engine,
  type FeedbackStyle,
  type ProviderStatus,
} from "./coach-client";
import { EngineSelect } from "./engine-select";
import { ListenReview } from "./listen-review";
import { LiveCoach } from "./live-coach";
import { Onboarding } from "./onboarding";
import { speakAsync, useVoices } from "./speech";
import {
  BusinessCommunication,
  FluencyTraining,
  GrammarCoach,
  MeetingAnalyzer,
  PronunciationLab,
  VocabularyBuilder,
} from "./workbench";

type PageId = "coach" | "review" | "grammar" | "vocabulary" | "pronunciation" | "fluency" | "business" | "meeting" | "progress" | "settings";

type PageInfo = { id: PageId; label: string; icon: LucideIcon; blurb: string; group: "talk" | "practice" | "you" };

const PAGES: PageInfo[] = [
  { id: "coach", label: "Live Coach", icon: Mic, blurb: "Talk with your coach. It listens, replies, and helps you fix mistakes.", group: "talk" },
  { id: "review", label: "Listen & Review", icon: Ear, blurb: "Let SpeakWise listen to a meeting or conversation, then see what you did well and what to improve.", group: "talk" },
  { id: "grammar", label: "Grammar", icon: SpellCheck, blurb: "Short lessons, quick exercises, and a sentence checker.", group: "practice" },
  { id: "vocabulary", label: "Vocabulary", icon: BookOpen, blurb: "Useful workplace words with meanings and a quiz.", group: "practice" },
  { id: "pronunciation", label: "Pronunciation", icon: AudioLines, blurb: "Listen to model phrases and practise tricky sounds.", group: "practice" },
  { id: "fluency", label: "Fluency", icon: Timer, blurb: "Speak for one minute without stopping.", group: "practice" },
  { id: "business", label: "Emails & messages", icon: Briefcase, blurb: "Make your work messages clear and polite.", group: "practice" },
  { id: "meeting", label: "Meeting notes", icon: Users, blurb: "Get feedback on notes or transcripts you're allowed to share.", group: "practice" },
  { id: "progress", label: "My progress", icon: TrendingUp, blurb: "A simple weekly routine to follow.", group: "you" },
  { id: "settings", label: "Settings", icon: SettingsIcon, blurb: "AI coach, voice, and preferences.", group: "you" },
];

const GROUPS: { id: PageInfo["group"]; label: string }[] = [
  { id: "talk", label: "Talk" },
  { id: "practice", label: "Practice" },
  { id: "you", label: "You" },
];

const FEEDBACK_STYLES = ["balanced", "gentle", "direct"] as const;
const ENGINE_VALUES = ["auto", "builtin", "ai"] as const;
const LISTEN_LANGS = [
  { id: "en-IN", label: "English (India)" },
  { id: "en-US", label: "English (US)" },
  { id: "en-GB", label: "English (UK)" },
  { id: "en-AU", label: "English (Australia)" },
] as const;
const PAUSES = [
  { ms: 1500, label: "Short (1.5 s)" },
  { ms: 2500, label: "Normal (2.5 s)" },
  { ms: 4000, label: "Long (4 s) — time to think" },
] as const;

export type Preferences = {
  feedbackStyle: FeedbackStyle;
  speakReplies: boolean;
  speechRate: number;
  listenLang: string;
  pauseMs: number;
  name: string;
};

const DEFAULT_PREFS: Preferences = {
  feedbackStyle: "balanced",
  speakReplies: true,
  speechRate: 1,
  listenLang: "en-IN",
  pauseMs: 2500,
  name: "",
};

function defaultListenLang(): string {
  const lang = typeof navigator === "undefined" ? "" : navigator.language;
  return LISTEN_LANGS.some((l) => l.id === lang) ? lang : "en-IN";
}

export function SpeakWiseApp({ displayName }: { displayName: string }) {
  const [page, setPage] = useState<PageId>("coach");
  const [menuOpen, setMenuOpen] = useState(false);
  const [engine, setEngine] = useState<Engine>("auto");
  const [status, setStatus] = useState<ProviderStatus | null>(null);
  const [prefs, setPrefs] = useState<Preferences>(DEFAULT_PREFS);
  const [serverStatus, setServerStatus] = useState<ProviderStatus | null>(null);
  const [onboarding, setOnboarding] = useState(false);

  /** Server key wins on the laptop; otherwise a key saved in this browser. */
  const applyStatus = (server: ProviderStatus | null) => {
    if (STATIC_SITE) {
      setStatus(browserStatus());
      return;
    }
    setServerStatus(server);
    setServerHasKey(server?.hasKey ?? false);
    setStatus(server && !server.hasKey && getBrowserKey() ? browserStatus() : server);
  };

  useEffect(() => {
    // Browser-only settings are loaded after hydration to avoid a server/client mismatch.
    /* eslint-disable react-hooks/set-state-in-effect */
    setEngine(readSetting("engine", ENGINE_VALUES, "auto"));
    let name = "";
    try {
      name = window.localStorage.getItem("speakwise.name") ?? "";
    } catch {
      /* ignore */
    }
    setPrefs({
      feedbackStyle: readSetting("feedbackStyle", FEEDBACK_STYLES, "balanced"),
      speakReplies: readSetting("speakReplies", ["on", "off"] as const, "on") === "on",
      speechRate: Number(readSetting("speechRate", ["0.8", "0.9", "1", "1.1"] as const, "1")),
      listenLang: readSetting("listenLang", LISTEN_LANGS.map((l) => l.id), defaultListenLang()),
      pauseMs: Number(readSetting("pauseMs", PAUSES.map((p) => String(p.ms)), "2500")),
      name,
    });
    let onboarded = false;
    try {
      onboarded = window.localStorage.getItem("speakwise.onboarded") === "yes";
    } catch {
      onboarded = true; // storage unavailable: don't block the app with a setup screen
    }
    if (STATIC_SITE) {
      applyStatus(null);
      setOnboarding(!onboarded);
      return;
    }
    /* eslint-enable react-hooks/set-state-in-effect */
    fetch("/api/coach")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: ProviderStatus | null) => {
        applyStatus(data);
        setOnboarding(!onboarded);
      })
      .catch(() => applyStatus(null));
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
    writeSetting("listenLang", next.listenLang);
    writeSetting("pauseMs", String(next.pauseMs));
    writeSetting("name", next.name);
  };

  const name = prefs.name.trim() || displayName;
  const aiOn = engine === "ai" || (engine === "auto" && (status?.hasKey ?? false));
  const current = PAGES.find((p) => p.id === page) ?? PAGES[0];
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
            <h1>SpeakWise</h1>
            <p>Speak better, every day.</p>
          </div>
          <button type="button" className="btn ghost menu-toggle" style={{ marginLeft: "auto", padding: 6 }} onClick={() => setMenuOpen(false)} aria-label="Close menu">
            <X size={16} />
          </button>
        </div>
        {GROUPS.map((group) => (
          <div key={group.id} className="nav-group">
            <div className="nav-label">{group.label}</div>
            <ul className="nav">
              {PAGES.filter((p) => p.group === group.id).map(({ id, label, icon: Icon }) => (
                <li key={id}>
                  <button type="button" aria-current={page === id ? "page" : undefined} onClick={() => go(id)} className={id === "coach" ? "nav-primary" : undefined}>
                    <Icon size={18} aria-hidden="true" />
                    {label}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      {menuOpen && <div className="scrim" onClick={() => setMenuOpen(false)} aria-hidden="true" />}

      <main className="main">
        <header className="topbar">
          <div className="row" style={{ alignItems: "flex-start", flexWrap: "nowrap" }}>
            <button type="button" className="btn ghost menu-toggle" onClick={() => setMenuOpen(true)} aria-label="Open menu" aria-expanded={menuOpen}>
              <Menu size={18} />
            </button>
            <div>
              <h2>{current.label}</h2>
              <p>{current.blurb}</p>
            </div>
          </div>
          <button type="button" className={`pill${aiOn ? " on" : ""}`} onClick={() => go("settings")} title="Change in Settings">
            <span className={`dot${aiOn ? " on" : ""}`} />
            {status === null ? "Checking…" : aiOn ? "AI coach on" : "Offline practice"}
          </button>
        </header>

        {page === "review" && <ListenReview name={name} engine={engine} prefs={prefs} status={status} onOpenSettings={() => go("settings")} />}
        {page === "coach" && <LiveCoach name={name} engine={engine} prefs={prefs} status={status} onOpenSettings={() => go("settings")} />}
        {page === "pronunciation" && <PronunciationLab engine={engine} prefs={prefs} />}
        {page === "grammar" && <GrammarCoach engine={engine} prefs={prefs} />}
        {page === "vocabulary" && <VocabularyBuilder engine={engine} prefs={prefs} />}
        {page === "fluency" && <FluencyTraining listenLang={prefs.listenLang} />}
        {page === "business" && <BusinessCommunication engine={engine} prefs={prefs} />}
        {page === "meeting" && <MeetingAnalyzer engine={engine} prefs={prefs} />}
        {page === "progress" && <Progress onOpen={go} />}
        {page === "settings" && (
          <SettingsPage
            displayName={displayName}
            prefs={prefs}
            onChange={updatePrefs}
            engine={engine}
            onEngineChange={changeEngine}
            status={status}
            onKeyChange={() => applyStatus(serverStatus)}
            showBrowserKey={STATIC_SITE || !(serverStatus?.hasKey ?? false)}
          />
        )}
      </main>
      {onboarding && (
        <Onboarding
          defaultName={prefs.name.trim() || displayName}
          needsKey={STATIC_SITE ? !getBrowserKey() : !(serverStatus?.hasKey ?? false) && !getBrowserKey()}
          onDone={(chosenName) => {
            writeSetting("onboarded", "yes");
            updatePrefs({ ...prefs, name: chosenName });
            applyStatus(serverStatus);
            setOnboarding(false);
          }}
        />
      )}
    </div>
  );
}

function Progress({ onOpen }: { onOpen: (id: PageId) => void }) {
  const routine: { day: string; task: string; page: PageId }[] = [
    { day: "Monday", task: "10 minutes of free conversation with the Live Coach", page: "coach" },
    { day: "Tuesday", task: "One grammar lesson and its exercises", page: "grammar" },
    { day: "Wednesday", task: "A work roleplay with the Live Coach (stand-up or client call)", page: "coach" },
    { day: "Thursday", task: "Five new words: read, quiz, and say a sentence for each", page: "vocabulary" },
    { day: "Friday", task: "One-minute fluency talk, then try to beat your word count", page: "fluency" },
  ];
  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="card">
        <h3>Suggested week (about 15 minutes a day)</h3>
        <ul className="routine">
          {routine.map((r) => (
            <li key={r.day}>
              <span className="day">{r.day}</span>
              <span>{r.task}</span>
              <button type="button" className="btn" onClick={() => onOpen(r.page)}>
                Start
              </button>
            </li>
          ))}
        </ul>
      </div>
      <div className="empty">
        <TrendingUp size={32} aria-hidden="true" />
        <p style={{ maxWidth: 520, margin: "8px auto 0" }}>
          Saved history and progress charts are not available yet, so nothing is tracked or made up. For now, end each Live Coach session
          with <strong>End &amp; summary</strong> to see what to remember.
        </p>
      </div>
    </div>
  );
}

function SettingsPage({
  displayName,
  prefs,
  onChange,
  engine,
  onEngineChange,
  status,
  onKeyChange,
  showBrowserKey,
}: {
  displayName: string;
  prefs: Preferences;
  onChange: (prefs: Preferences) => void;
  showBrowserKey: boolean;
  engine: Engine;
  onEngineChange: (engine: Engine) => void;
  status: ProviderStatus | null;
  onKeyChange: () => void;
}) {
  const [cleared, setCleared] = useState(false);
  const voices = useVoices();
  const [voiceName, setVoiceName] = useState(() => {
    try {
      return typeof window === "undefined" ? "" : (window.localStorage.getItem("speakwise.voice") ?? "");
    } catch {
      return "";
    }
  });

  return (
    <div className="grid cols-2">
      <section className="card stack">
        <h3>AI coach</h3>
        <EngineSelect value={engine} onChange={onEngineChange} status={status} />
        {showBrowserKey ? (
          <BrowserKeyCard status={status} onKeyChange={onKeyChange} />
        ) : (
          <p className="small muted" style={{ margin: 0 }}>
            {status ? `${status.provider}, model ${status.model}, key ${status.hasKey ? "configured" : "not configured"}.` : "Checking…"} To change it,
            edit <code>ANTHROPIC_API_KEY</code> / <code>ANTHROPIC_MODEL</code> in <code>.env.local</code> and restart the app.
          </p>
        )}
        <label className="field">
          How strict should the coach be?
          <select value={prefs.feedbackStyle} onChange={(e) => onChange({ ...prefs, feedbackStyle: e.target.value as FeedbackStyle })}>
            <option value="gentle">Gentle — only important mistakes</option>
            <option value="balanced">Balanced — one useful fix each turn</option>
            <option value="direct">Direct — correct every clear mistake</option>
          </select>
        </label>
      </section>

      <section className="card stack">
        <h3>You and your voice</h3>
        <label className="field">
          Your name
          <input
            type="text"
            value={prefs.name}
            placeholder={displayName}
            maxLength={40}
            onChange={(e) => onChange({ ...prefs, name: e.target.value })}
          />
        </label>
        <label className="field">
          Your English accent (helps the browser understand you)
          <select value={prefs.listenLang} onChange={(e) => onChange({ ...prefs, listenLang: e.target.value })}>
            {LISTEN_LANGS.map((l) => (
              <option key={l.id} value={l.id}>
                {l.label}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Pause before the coach replies
          <select value={String(prefs.pauseMs)} onChange={(e) => onChange({ ...prefs, pauseMs: Number(e.target.value) })}>
            {PAUSES.map((p) => (
              <option key={p.ms} value={p.ms}>
                {p.label}
              </option>
            ))}
          </select>
        </label>
        <label className="check">
          <input type="checkbox" checked={prefs.speakReplies} onChange={(e) => onChange({ ...prefs, speakReplies: e.target.checked })} />
          <span>Coach speaks replies out loud</span>
        </label>
        <div className="row" style={{ flexWrap: "nowrap" }}>
          <label className="field" style={{ flex: 1 }}>
            Coach voice
            <select
              value={voiceName}
              onChange={(e) => {
                setVoiceName(e.target.value);
                writeSetting("voice", e.target.value);
              }}
            >
              <option value="">Automatic</option>
              {voices.map((v) => (
                <option key={v.name} value={v.name}>
                  {v.name} ({v.lang})
                </option>
              ))}
            </select>
          </label>
          <label className="field" style={{ width: 150 }}>
            Speed
            <select value={String(prefs.speechRate)} onChange={(e) => onChange({ ...prefs, speechRate: Number(e.target.value) })}>
              <option value="0.8">Slow</option>
              <option value="0.9">A bit slow</option>
              <option value="1">Normal</option>
              <option value="1.1">A bit fast</option>
            </select>
          </label>
        </div>
        <div className="row">
          <button type="button" className="btn" onClick={() => void speakAsync(`Hi ${prefs.name.trim() || displayName}, this is how I sound.`, prefs.speechRate)}>
            Test voice
          </button>
          <button
            type="button"
            className="btn danger"
            onClick={() => {
              clearSettings();
              setVoiceName("");
              onChange({ ...DEFAULT_PREFS, listenLang: defaultListenLang() });
              onEngineChange("auto");
              onKeyChange();
              setCleared(true);
            }}
          >
            {STATIC_SITE ? "Reset everything (removes saved key)" : "Reset preferences"}
          </button>
          {cleared && (
            <span className="small muted" role="status">
              Done.
            </span>
          )}
        </div>
      </section>

      <section className="card stack" style={{ gridColumn: "1 / -1" }}>
        <h3>Privacy</h3>
        <ul className="clean small muted">
          <li>Settings are stored only in this browser.</li>
          <li>Voice input uses your browser&apos;s speech recognition, which may send audio to the browser maker (for example Google in Chrome).</li>
          <li>With the AI coach on, the text of what you say or type is sent to Claude. Offline practice sends nothing to an AI service.</li>
          <li>The coach receives text only, so it cannot judge your pronunciation or accent. Conversations are not saved.</li>
        </ul>
      </section>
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
    setMessage("Key saved. The AI coach is ready.");
    onKeyChange();
  };

  return (
    <div className="stack" style={{ gap: 10 }}>
      <p className="small" style={{ margin: 0 }}>
        Claude key: <strong>{saved ? `saved in this browser (${status?.model})` : "not added yet"}</strong>
      </p>
      <form
        className="row"
        style={{ flexWrap: "nowrap" }}
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <input
          type="password"
          autoComplete="off"
          spellCheck={false}
          value={key}
          onChange={(e) => setKey(e.target.value)}
          placeholder={saved ? "Paste a new key to replace it" : "Paste your Claude API key (sk-ant-…)"}
          aria-label="Claude API key"
        />
        <button type="submit" className="btn primary" disabled={!key.trim()}>
          Save
        </button>
      </form>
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
      <p className="small muted" style={{ margin: 0 }}>
        The key stays in this browser only (never in the website or GitHub) and is used to call Claude directly. Don&apos;t save it on a shared
        computer, and set a spend limit in the Claude Console.
      </p>
    </div>
  );
}
