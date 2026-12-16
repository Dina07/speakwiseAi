"use client";

import { ArrowRight, ExternalLink, KeyRound, Loader2, Sparkles } from "lucide-react";
import { useState } from "react";
import { setBrowserKey } from "./coach-client";

/**
 * First-visit setup: the learner's name, then (when no key is configured on
 * the server) their Claude API key. Both are stored only in this browser.
 */
export function Onboarding({
  defaultName,
  needsKey,
  onDone,
}: {
  defaultName: string;
  needsKey: boolean;
  onDone: (name: string) => void;
}) {
  const [step, setStep] = useState<"name" | "key">("name");
  const [name, setName] = useState(defaultName === "User" ? "" : defaultName);
  const [key, setKey] = useState("");
  const [checking, setChecking] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const finishName = () => {
    if (!name.trim()) return;
    if (needsKey) setStep("key");
    else onDone(name.trim());
  };

  const saveKey = async () => {
    const trimmed = key.trim();
    if (!trimmed.startsWith("sk-ant-")) {
      setMessage("Claude API keys start with sk-ant-. Please check what you pasted.");
      return;
    }
    setChecking(true);
    setMessage(null);
    const { verifyKey } = await import("./static-coach");
    const problem = await verifyKey(trimmed);
    setChecking(false);
    if (problem && !problem.startsWith("Could not reach") && !problem.startsWith("The key could not be checked")) {
      setMessage(problem);
      return;
    }
    setBrowserKey(trimmed);
    onDone(name.trim());
  };

  return (
    <div className="modal-backdrop">
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="onboarding-title">
        <div className="brand-mark" aria-hidden="true" style={{ width: 44, height: 44, borderRadius: 12 }}>
          <Sparkles size={22} />
        </div>

        {step === "name" ? (
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              finishName();
            }}
          >
            <h2 id="onboarding-title">Welcome to SpeakWise!</h2>
            <p className="muted" style={{ margin: 0 }}>
              Your personal English coach. Talk with it, get gentle corrections, and get feedback on real meetings.
            </p>
            <label className="field">
              What should your coach call you?
              <input type="text" value={name} maxLength={40} autoFocus onChange={(e) => setName(e.target.value)} placeholder="Your first name" />
            </label>
            <div className="row" style={{ justifyContent: "flex-end" }}>
              <button type="submit" className="btn primary" disabled={!name.trim()}>
                Next <ArrowRight size={16} />
              </button>
            </div>
          </form>
        ) : (
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              void saveKey();
            }}
          >
            <h2 id="onboarding-title">
              <KeyRound size={20} style={{ verticalAlign: "-3px" }} /> Turn on your AI coach
            </h2>
            <p className="muted" style={{ margin: 0 }}>
              Hi {name.trim()}! The live coach and meeting reviews use Claude. Add your own Claude API key:
            </p>
            <ol className="steps">
              <li>
                Open{" "}
                <a href="https://platform.claude.com/settings/keys" target="_blank" rel="noreferrer">
                  platform.claude.com <ExternalLink size={12} />
                </a>{" "}
                and sign in.
              </li>
              <li>Add a little credit under Billing (a few dollars lasts a long time).</li>
              <li>Create an API key, copy it, and paste it below.</li>
            </ol>
            <label className="field">
              Claude API key
              <input
                type="password"
                autoComplete="off"
                spellCheck={false}
                autoFocus
                value={key}
                onChange={(e) => setKey(e.target.value)}
                placeholder="sk-ant-…"
              />
            </label>
            {message && (
              <div className="error small" role="alert">
                {message}
              </div>
            )}
            <p className="small muted" style={{ margin: 0 }}>
              The key is saved only in this browser and sent only to Claude. Don&apos;t use this on a shared computer. You can change or remove
              it any time in Settings.
            </p>
            <div className="row" style={{ justifyContent: "space-between" }}>
              <button type="button" className="link-btn" onClick={() => onDone(name.trim())}>
                Skip for now (offline practice only)
              </button>
              <button type="submit" className="btn primary" disabled={!key.trim() || checking}>
                {checking ? <Loader2 size={16} className="spin" /> : null} {checking ? "Checking…" : "Check & save"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
