# 05 — AI & Development Log (required in the submission PDF)

Fill this in as you work. Judges want to see that **you** directed the AI: what you asked, what you kept, what you changed, and why.

## AI tools used
| Tool | Used for |
|---|---|
| Claude Code (Claude Opus) | Research, spec writing, code generation, debugging |
| OpenRouter (`google/gemini-3.5-flash-lite`) or Groq (`qwen/qwen3.8-27b`) vision models, via one OpenAI-compatible client (inside Saathi) | Image understanding and explanations at runtime |
| Browser Web Speech API | Text-to-speech and speech-to-text (not generative AI) |
| _add more…_ | |

## Log

| Time (IST) | Who | Tool | Prompt / task (short) | What the AI produced | What we changed or decided, and why |
|---|---|---|---|---|---|
| 19 Dec 11:00 | Team | Claude Code | "Which problem statement should we target?" | Compared all 5 topics against the rubric; recommended TC3 narrowed to diagram explanation | We agreed; chose a study-companion angle for Indian-language students |
| 19 Dec 11:30 | Team | Claude Code | "Research this topic and write spec files" | Research with citations, product, technical and build specs | Reviewed the stats; flagged old figures (2018 interpreter count, 2002 Braille data) |
| 19 Dec 12:00 | Dev | Claude Code (Opus 5.5) | M0: "Scaffold Next.js, deploy a public URL first" (BUILD_PROMPT.md) | Next.js 16 + Tailwind 4 + TypeScript app, git repo, GitHub push, Vercel production deploy at https://saathi-swart-eight.vercel.app | Kept the stack lean (Next.js, Tailwind, zod, Anthropic SDK only). The model loaded the `claude-api` skill before writing any LLM code, so the SDK calls come from current docs, not memory |
| 19 Dec 12:45 | Dev | Claude Code (Opus 5.5) | M1: explain flow: photo → resize → `/api/explain` → strict JSON → chunked speech | Canvas resize to 1600 px JPEG; Claude call using structured outputs (`messages.parse` + zod schema) at low effort for speed; sentence chunker (splits on . ? ! ।) so Chrome does not cut speech off; Pause / Repeat / Speed controls | We chose **tap-to-talk instead of hold-to-talk** (hold is awkward with TalkBack), and **Pause = cancel + resume from the same sentence**, because `speechSynthesis.pause()` is unreliable on Android |
| 19 Dec 13:00 | Dev | Claude Code (Opus 5.5) | "Build without the API key for now" | `MOCK_AI=1` mode with canned sample answers in all three languages; `/api/explain` returns a clear "AI key not configured" error when no key is set | Lets us build and test the UI and speech before the key arrives. The production URL currently runs with `MOCK_AI=1`; **remove it once `ANTHROPIC_API_KEY` is set in Vercel** |
| 19 Dec 13:00 | Dev | Claude Code (Opus 5.5) | Visual design | Blackboard-green and turmeric palette (Indian classroom and notebook covers); Mukta font for Latin + Devanagari; huge tap targets; yellow-on-black high-contrast mode | Rejected a generic cream/terracotta look; one bold element (the turmeric "Explain" button), everything else quiet |
| 19 Dec 13:30 | Dev | Claude Code (Opus 5.5) | M2: Hindi and Marathi + `web-design-guidelines` review | Prompts per language (English exam terms kept in brackets), all UI strings in en/hi/mr, `<html lang>` switching, voice picker with Marathi→Hindi voice fallback and a help link, switching language re-explains the page; review fixed: border contrast raised to 3.5:1, sticky controls no longer hide focused items, translated skip link, confirm before clearing captions, input labels and autocomplete, hover states | Contrast measured: body text 13.7:1, secondary text 7.5:1, high-contrast mode 16.6:1. The first visit picks Hindi or Marathi automatically if the browser language is set to it |
| 19 Dec 14:00 | Dev | Claude Code (Opus 5.5) | M3: voice follow-ups + live captions | Tap-to-talk question button (stops Saathi's voice first so it doesn't transcribe itself) plus a text box; history of the last 6 turns sent with the same image; captions page with continuous recognition, grey interim text, auto-restart when Chrome stops after silence, Pause, Clear (with confirm) and Save as .txt | Captions don't announce every word to screen readers (that would talk over the teacher); only start and stop are announced |
| 19 Dec 14:30 | Dev | Claude Code (Opus 5.5) | M4: accessibility pass + break-ui | Single polite live region, focus moves to the result heading and then to each answer, Space/R/Q/? shortcuts with a help dialog, text size up to 150%, yellow-on-black mode, 45 s client timeout, friendly errors in all 3 languages (no key, no internet, too large, not a picture, mic blocked, no voice) | Found and fixed: speech buttons overflowed at 320 px with 150% Marathi text (now they wrap, and the bar is only sticky at normal size); captions auto-scroll was moving the whole page. **Lighthouse Accessibility: 100 / 100 / 100** (home, explain, captions; mobile, live URL) |
| 19 Dec 15:00 | Dev | Claude Code (Opus 5.5, review subagent) | Independent pre-deploy code review: secrets, unhandled errors, speech bugs, Android quirks | No secrets in git or in the browser bundle. It found 9 real bugs: late answers overwriting a newer page; a captions language switch leaving a second mic running; recognition restarting in a tight loop on Android `audio-capture` errors; timeouts that didn't line up (SDK 2×55 s vs route 60 s vs client 45 s); a stuck "listening" button; a second 429 shown as a generic error; corrupt saved settings crashing every page; the mic left running after leaving the page; Android dropping speech right after `cancel()` | All 9 fixed: request ids drop stale responses; each caption session has its own id; auto-restart happens only after silence; one 50 s attempt inside the 60 s route with a 58 s client timeout; saved settings are validated; cleanup on leaving the page; a 60 ms gap after `cancel()` |
| 19 Dec 15:30 | Team + Dev | Claude Code (Opus 5.5) | Switched from Claude to OpenRouter/Groq: cost and free-tier access for a student team; documented the model choice | One OpenAI-compatible client (`lib/ai/openai-compatible.ts`) chosen by `AI_PROVIDER`, `OPENROUTER_API_KEY` / `GROQ_API_KEY` and `AI_MODEL`. Image sent as an `image_url` data URI; strict `json_schema` output, falling back to `json_object` if the model rejects it, then a zod check with one repair retry; strips `<think>` blocks; maps 429 to the existing "busy, retrying" path; sends OpenRouter's `HTTP-Referer` and `X-Title` headers. Removed the Claude and Gemini code and the Anthropic SDK | Model IDs were taken from OpenRouter's live `/models` list and Groq's docs, not from memory. That check showed Groq's Llama 4 Scout vision model was **deprecated on 17 Jul 2026**, so the Groq default is `qwen/qwen3.8-27b`. OpenRouter default: `google/gemini-3.5-flash-lite` (cheap, vision, strong Devanagari, structured outputs); `google/gemma-4-31b-it:free` is the zero-cost option |

## Prompt-engineering iterations (the strongest evidence for "Use of AI")
Record each change to the Saathi system prompt: version, what went wrong, and what you changed.

| Version | Problem observed | Change made | Result |
|---|---|---|---|
| v1 | (baseline) | Role "your words are their eyes"; language rule with English exam terms in brackets; quality check first with one body-relative retake instruction; spatial order for diagrams; honesty rule (never invent labels); speech-friendly output (no markdown or emojis); strict JSON via structured outputs | To be measured on the /samples images once the API key is set |

## Testing log
| Test | Device / browser | Language | Result | Fix |
|---|---|---|---|---|
| Public URL loads (/, /explain, /captions) | Vercel prod, curl | — | 200 OK | — |
| Upload → explanation shown, focus on heading | Desktop Chromium (Claude browser pane), live URL, MOCK_AI | en | Pass | — |
| Explain + typed follow-up, focus moves to answer | Chromium at 320×700, 150% text, high contrast | mr | Pass | Speech buttons overflowed → made them wrap |
| No API key configured | Chromium, local | mr | Clear message in Marathi, no crash | — |
| Microphone blocked | Chromium (mic blocked) | mr | Friendly "allow the microphone or type instead" message | — |
| Lighthouse Accessibility | Lighthouse mobile, live URL | en | 100 on all 3 pages | — |
| Real AI explanation (heart, leaf, eye, graph, text, maths, blurry, dark, non-study) | — | en/hi/mr | **Pending API key** | — |
| Android Chrome: camera, TTS en/hi/mr, STT, TalkBack | — | all | **Pending: needs a real phone** | — |
