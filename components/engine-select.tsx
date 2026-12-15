"use client";

import type { Engine, ProviderStatus } from "./coach-client";

const ENGINES: { value: Engine; label: string }[] = [
  { value: "auto", label: "Automatic" },
  { value: "builtin", label: "Built-in practice" },
  { value: "ai", label: "AI provider" },
];

export function describeEngine(engine: Engine, status: ProviderStatus | null): string {
  if (engine === "builtin") return "Predefined exercises. No AI request is made and no key is needed.";
  if (!status) return "Checking provider configuration…";
  if (engine === "auto") {
    return status.hasKey
      ? `A key is configured, so requests go to ${status.provider} (${status.model}). Errors are shown, not hidden.`
      : "No API key is configured, so built-in practice is used.";
  }
  if (!status.hasKey && !status.local) {
    return `No API key is configured for ${status.provider}. AI requests will fail until a key is set in .env.local.`;
  }
  return `Text is sent to ${status.provider} at ${status.host} (model ${status.model})${status.local ? " on this computer" : ""}.`;
}

export function EngineSelect({
  value,
  onChange,
  status,
}: {
  value: Engine;
  onChange: (engine: Engine) => void;
  status: ProviderStatus | null;
}) {
  return (
    <fieldset className="engine" style={{ border: 0, padding: 0, margin: 0 }}>
      <legend className="small muted" style={{ marginBottom: 6 }}>
        Practice mode
      </legend>
      <div className="segmented">
        {ENGINES.map((engine) => (
          <label key={engine.value}>
            <input
              type="radio"
              name="engine"
              value={engine.value}
              checked={value === engine.value}
              onChange={() => onChange(engine.value)}
            />
            {engine.label}
          </label>
        ))}
      </div>
      <span className="small muted" aria-live="polite">
        {describeEngine(value, status)}
      </span>
    </fieldset>
  );
}
