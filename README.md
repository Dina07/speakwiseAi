# SpeakWise AI

**Speak Better. Communicate Smarter. Grow Confidently.**

A personal English speaking and workplace communication coach that runs on your own laptop. It works fully **without an API key, AI endpoint, model download, or Ollama**. An OpenAI-compatible AI provider is optional.

## Quick start (Windows PowerShell)

```powershell
npm install
if (-not (Test-Path .env.local)) { Copy-Item .env.example .env.local }
npm run dev
```

Open <http://localhost:9999>. Requires Node.js 22.6 or newer.

Production-style use:

```powershell
npm run build
npm run start
```

The app binds to `127.0.0.1:9999`. `npm run start` needs an existing build. Stop the dev server before starting another instance on the same port.

## GitHub Pages (static site)

Live site: <https://dina07.github.io/speakwiseAi/>

```powershell
npm run build:pages   # builds the static site into ./docs
git add docs; git commit -m "Update GitHub Pages build"; git push
```

One-time setup: on GitHub, open the repository's **Settings → Pages**, choose **Deploy from a branch**, branch **main**, folder **/docs**.

How the static site differs from the laptop version:

- There is no server, so `.env.local` is never used and never published. The display name is always "User".
- Built-in practice runs entirely in the browser.
- For AI, open **Settings** on the site and paste your own Claude API key. It is stored only in that browser's local storage and the browser calls `api.anthropic.com` directly. Don't save it on a shared computer, set a spend limit in the Claude Console, and use **Remove key** when done.
- The build script aborts if anything that looks like an API key ends up in `docs/`.
- If the repository is renamed, set `PAGES_BASE_PATH=/new-name` when building.

## Configuration (`.env.local`)

| Variable | Purpose |
| --- | --- |
| `USERNAME` | Display name. Blank shows "User". Read only from `.env.local` / `.env`, so the Windows system `USERNAME` does not replace it. |
| `AI_PROVIDER` | `anthropic` (Claude) or `openai` (OpenAI-compatible). Blank: Claude if `ANTHROPIC_API_KEY` is set, otherwise OpenAI-compatible. |
| `ANTHROPIC_API_KEY` | Claude API key from <https://platform.claude.com>. Stays on the server. |
| `ANTHROPIC_MODEL` | Claude model, default `claude-opus-5-5`. `claude-haiku-5-5` is much cheaper for short coaching replies. |
| `OPENAI_BASE_URL` | OpenAI-compatible API root, e.g. `https://api.openai.com/v1` or `http://127.0.0.1:11434/v1` (Ollama). |
| `OPENAI_MODEL` | Model or deployment name. |
| `OPENAI_API_KEY` | API key. Stays on the server; never sent to the browser. |
| `START_OLLAMA` | `true` lets `npm run start` reuse or start an **already installed** Ollama. Off by default; never downloads anything. |

`.env.local` overrides `.env`, including blank values. Restart the app after changing settings. Never commit or share files that contain keys.

### Practice modes

- **Automatic**: uses the AI provider when `OPENAI_API_KEY` is set, otherwise built-in practice. If the provider fails, you get an error, not a silent fallback.
- **Built-in practice**: predefined content; no AI request.
- **AI provider**: always uses the configured endpoint. A local endpoint (localhost) works without a key, so pick this mode for keyless Ollama.

Azure OpenAI: use the resource's `/openai/v1` root as `OPENAI_BASE_URL` and the deployment name as `OPENAI_MODEL`. If public network access is disabled, a key alone is not enough; you need approved private-network access.

## What is implemented

| Area | Built-in (no key) | With AI provider |
| --- | --- | --- |
| Grammar Coach | 6 lessons with rules, examples, 18 exercises with exact answer checking; pattern checker for 15 common mistakes plus 3 regional-usage clarity notes | Full text review |
| Vocabulary Builder | 24 workplace words across 5 topics: meaning, example, Listen, meaning quiz, a check that your sentence contains the word | Explain any word or improve a sentence |
| **Live Coach** (home) | Hands-free voice loop with fixed questions or fixed scenario lines (cannot correct you) | Hands-free spoken conversation on 8 topics/workplace roleplays: replies aloud, corrects one mistake per turn with a correction card, asks you to repeat, end-of-session summary |
| **Listen & Review** | Listens to a stand-up, meeting or conversation until you press Stop (consent required). Measures your talk time, words per minute, share of words, filler words and hedges from the transcript, and runs the pattern checker on your lines | Adds a coaching review of your own lines: summary, what you did well (with quotes), where to improve (with better versions), grammar fixes, useful phrases, next steps |
| First-run setup | Asks for your name, stored in this browser | Also asks for a Claude API key, checks it and stores it in this browser only. Skipped automatically if the server already has a key |
| Pronunciation Lab | 5 drills with model audio from browser speech synthesis | Word-stress and linking tips **from text only** |
| Fluency Training | Timed talk with live dictation; word count and words-per-minute calculated from the recognized text | — |
| Business Communication | Sentence-length measurements, pattern check, phrase bank | Rewrite with explanations |
| Meeting Analyzer | Self-review checklist only | Analysis of pasted notes/transcripts (consent checkbox required) |
| Settings | Feedback style, spoken replies, speaking rate (stored in this browser), reset | Feedback style shapes AI replies |

Voice input uses the browser's speech recognition where supported (Chrome, Edge); typing always works. Browser speech recognition may send audio to the browser vendor even in built-in mode.

## Honest limitations

- The built-in grammar checker matches known patterns only. "No match" does not mean the text is correct.
- Built-in scenarios and conversation prompts are fixed and do not react to what you say. Your replies are not assessed.
- **No pronunciation or accent assessment.** No audio is analysed by SpeakWise. The AI only receives text.
- Built-in mode does not give a coaching review of meeting transcripts, only measurements and pattern checks. No audio upload.
- Listen & Review relies on browser speech recognition, which cannot tell voices apart. In "Everyone in the room" mode you mark your own turns with the "I'm speaking" toggle (Space key) or by flipping a line's label; feedback is only given on lines marked as yours. Transcripts are kept in memory only and are gone when you discard them or close the tab.
- **Nothing is saved**: no database, session history, mistake history, scores, or analytics. Dashboard, Mistake History, and Progress Analytics show empty states rather than invented data. The Learning Plan is a general routine, not personalised.
- No accounts, Prisma/PostgreSQL, PDF reports, cloud audio storage, or Teams integration.
- The browser UI has been type-checked, linted, built, and smoke-tested over HTTP, but there is no end-to-end browser test suite. Microphone behaviour depends on the browser and permissions.

## Project structure

```
app/page.tsx                 Entry page; reads the display name per request
app/layout.tsx, globals.css  Layout and dark theme
app/api/coach/route.ts       Validation (Zod), mode selection, provider call; GET returns secret-free status
components/speakwise-app.tsx Navigation, dashboard, learning plan, settings
components/engine-select.tsx Automatic / Built-in / AI selector
components/workbench.tsx     Grammar, vocabulary, pronunciation, fluency, business, meeting pages
components/voice-session.tsx Conversation and roleplay sessions
components/speech.ts         Browser speech recognition and synthesis helpers
components/coach-client.ts   Client fetch helper and local settings
lib/practice.ts              All built-in content and rules
lib/ai.ts                    Prompts and OpenAI-compatible chat-completions call
lib/provider-config.ts       Provider settings from env files
lib/display-name.ts          USERNAME from env files
scripts/start.mjs            Production start, optional Ollama
tests/                       Node test runner tests
```

## Validation

```powershell
npm run test:practice   # built-in rules, content integrity, config, MOCK provider path
npm run test:start      # start-script options and Ollama opt-in
npm run lint
npm run typecheck
npm run build
```

The provider tests use a **mock** `fetch` and are not real AI calls.

## Next steps (from the project roadmap)

1. Local progress history with consent, export, and deletion.
2. Real pronunciation assessment only through a supported audio-assessment service.
3. Meeting audio only after consent, storage, and deletion safeguards exist.
4. Browser end-to-end and accessibility tests.
