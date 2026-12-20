# 03 — Technical Spec: Saathi

## 1. Stack (picked for speed to a public URL in under 24 h)

| Layer | Choice | Why |
|---|---|---|
| Framework | **Next.js (App Router) + TypeScript** | One repo for the UI and the server route that hides the API key; one-click Vercel deploy |
| Styling | **Tailwind CSS** | Fast; easy high-contrast and text-size themes via CSS variables |
| Vision + explanation | **Multimodal LLM behind one server route**, through one OpenAI-compatible client and a **provider chain** (20 Dec): Groq `qwen/qwen3.8-27b` (free) first, then OpenRouter `google/gemini-3.5-flash-lite` (paid) on a rate limit with retry-after over 5 s, 5xx, timeout, invalid JSON, no credit or a rejected key. Only providers with a key set take part; `AI_FALLBACK_ORDER` overrides the order; a provider that just failed cools down per server instance. The response carries a `provider` field for debugging (not shown in the UI) and the server logs which provider answered. Structured output via `response_format` json_schema, falling back to json_object, then zod validation with one repair retry | The key never reaches the browser. OpenRouter and Groq give a student team cheap or free access, and either one can be swapped in on the day if a key or quota fails. (Changed from Claude on 19 Dec: see the AI log) |
| Text-to-speech | **Browser `speechSynthesis`** (free); optional cloud TTS fallback (stretch S5) | Works offline-ish and costs nothing |
| Speech-to-text | **Browser `webkitSpeechRecognition` / `SpeechRecognition`** (Chrome/Edge/Android Chrome) | Live captions and voice questions for free; supports `en-IN`, `hi-IN`, `mr-IN` |
| Image prep | Client-side canvas resize to ≤ 1600 px on the long edge, JPEG quality 0.85 | Faster uploads, fewer tokens, under request-size limits |
| Hosting | **Vercel** (free) | The public HTTPS link is required by the rules; camera and mic need HTTPS |
| State | React state + `localStorage` (settings, saved notes) | No database needed |

> Model IDs must be checked against the provider's live model list (OpenRouter `/api/v1/models`, Groq docs), not written from memory.

## 2. Architecture

```
[Phone browser]
  ├─ Camera/upload → resize (canvas) → base64 JPEG
  ├─ POST /api/explain {image, lang, mode, history[]} ──► [Next.js route handler]
  │                                                       ├─ validates input (zod), size cap
  │                                                       ├─ builds system prompt (lang, mode)
  │                                                       ├─ calls LLM (OpenRouter | Groq)
  │                                                       └─ returns JSON {quality, summary, explanation, ...}
  ├─ speechSynthesis.speak(summary + explanation) in lang voice
  ├─ SpeechRecognition (lang) → question text → POST /api/explain {image, question, history}
  └─ Live captions: SpeechRecognition continuous + interimResults → big caption view
```

### Files (suggested)
```
app/
  layout.tsx            # <html lang>, skip link, theme provider, font
  page.tsx              # Home: two big mode buttons + language/settings
  explain/page.tsx      # Flow A
  captions/page.tsx     # Flow B
  api/explain/route.ts  # POST: vision explanation + follow-ups
lib/
  ai/provider.ts        # interface Explainer { explain(req): Promise<ExplainResult> }
  ai/openai-compatible.ts  # OpenRouter / Groq chat-completions client
  ai/mock.ts            # MOCK_AI=1 canned answers
  ai/prompts.ts         # system prompts per language/mode
  speech/tts.ts         # voice loading, lang matching, speak/pause/resume/cancel, chunking
  speech/stt.ts         # recognition wrapper: start/stop, auto-restart, interim/final
  image.ts              # resize + compress to base64
  i18n.ts               # UI strings en/hi/mr
  schema.ts             # zod schemas for request/response
components/
  BigButton.tsx, LanguagePicker.tsx, SettingsPanel.tsx, SpeechControls.tsx,
  LiveRegion.tsx, CaptionView.tsx, ChatThread.tsx
```

## 3. API contract: `POST /api/explain`

**Request**
```ts
{
  image: string;            // base64 JPEG (no data: prefix), ≤ ~4 MB after resize
  lang: "en" | "hi" | "mr";
  detail: "quick" | "tutor"; // default "tutor"
  question?: string;         // present for follow-ups
  history?: { role: "user" | "assistant"; text: string }[]; // last ≤ 6 turns
}
```

**Response (200)**
```ts
{
  quality: { ok: boolean; issue?: "blurry" | "dark" | "cropped" | "no_content" | "glare"; guidance?: string };
  contentType: "text" | "diagram" | "graph" | "table" | "math" | "mixed" | "other";
  title: string;           // e.g. "Diagram of the human heart"
  summary: string;         // 1–2 sentences, in lang
  explanation: string;     // spoken-friendly, in lang, short paragraphs
  keyTerms?: { term: string; meaning: string }[];
  answer?: string;         // only for follow-up questions
}
```
**Errors**: `400` bad input, `413` image too large, `429` rate limit (the UI says "Saathi is busy, trying again…" and retries once after 2 s), `500` provider error (the UI speaks a friendly message). Always return JSON. Never leak stack traces or keys.

The model must return **strict JSON**. Use the provider's structured-output or JSON mode if available, and otherwise parse it defensively and repair or retry once.

## 4. Prompt design (the "Use of AI" score lives here; document it in the AI log)

**System prompt (core ideas; keep it in `lib/ai/prompts.ts`)**
- Role: "You are Saathi, a patient study tutor for a blind or low-vision Indian school student (Class 8–12, CBSE/State Board). The student cannot see the image. Your words are their eyes."
- Language: "Respond entirely in {English | Hindi (Devanagari) | Marathi (Devanagari)}. Keep scientific terms in English in brackets the first time, e.g. 'अलिंद (atrium)'. Students learn exam terms in English."
- Quality first: "If the image is blurry, too dark, cut off, or shows no study material, set quality.ok=false and give ONE short, concrete instruction for how to retake it, assuming the user cannot see the screen ('Hold the phone higher, about one arm's length above the page')."
- Diagram method: "Start with what kind of figure it is and its title. Then describe the overall layout. Then go through the labelled parts in a consistent spatial order (top to bottom, left to right), saying where each part is and what it does. Then explain how the parts connect (flow, arrows, cycles). End with one line on why it matters for exams."
- Graphs: axes, units, trend, highest and lowest points, and what the graph shows.
- Text pages: read the text faithfully in reading order. Don't summarise unless detail='quick'. Describe any inline figures.
- Math: read equations in speakable form ("x squared plus 2x equals 0").
- Honesty: "Never invent labels or text you cannot read. Say 'one label is unclear' instead."
- Speech-friendly: no markdown, no bullet symbols, no emojis. Short sentences. Numbers written as they'd be spoken.
- Output: strict JSON matching the schema.

**Follow-ups**: send the same image again plus the last ≤ 6 turns of history and the new question. Answer in at most 4 sentences, spatially grounded ("To the right of the left ventricle…").

## 5. Speech details

### TTS (`lib/speech/tts.ts`)
- Load voices with `speechSynthesis.getVoices()`, and again on `voiceschanged`. Pick a voice by `lang` prefix (`mr` → `mr-IN`, `hi` → `hi-IN`, `en` → prefer `en-IN`, then any `en`).
- **Fallback**: if there's no Marathi voice, try a Hindi voice for Devanagari text (it reads Devanagari reasonably). Otherwise show "Your device has no Marathi voice. Showing text." and a link explaining how to install the Google TTS Marathi voice on Android. Stretch: cloud TTS.
- **Chunking**: Chrome cuts off long utterances. Split text on sentence boundaries (`.`, `?`, `!`, `।`) into chunks under ~200 characters and queue them.
- Controls: pause, resume, cancel, repeat, and rate (0.8–1.4) saved in settings.
- Call `speechSynthesis.cancel()` before starting a new response.

### STT (`lib/speech/stt.ts`)
- Feature-detect `window.SpeechRecognition || window.webkitSpeechRecognition`. If it's missing, show a text input instead and explain why.
- `lang` = `en-IN` / `hi-IN` / `mr-IN`. Captions use `continuous=true` and `interimResults=true`.
- **Auto-restart** on `onend` while captions are active (Chrome stops after silence or about 60 s).
- Push-to-talk for questions: `continuous=false`; the final result triggers the API call.
- **Pause TTS while listening** so Saathi doesn't transcribe itself.

## 6. Accessibility implementation notes
- Use semantic HTML first: `<button>`, `<main>`, `<h1>`, `<label>`; ARIA only where needed.
- Make one `<div aria-live="polite" aria-atomic="true">` the single status announcer, and route all status messages through it.
- After results load, move focus to the result heading.
- Themes use CSS variables: `default`, `high-contrast` (yellow on black, 7:1 or better), and `large-text` scale (1×, 1.25×, 1.5×).
- Show focus rings of at least 3 px. Make buttons at least 56 px tall on mobile.
- Set `<html lang>` to the selected language so screen readers switch pronunciation.
- Test with Lighthouse Accessibility (target ≥ 95), axe DevTools and a real screen reader.

## 7. Security, privacy and limits
- Keep API keys only in server env and set them in the Vercel dashboard. **Never commit `.env*`** (it's in `.gitignore`; only `.env.example` is tracked). Server env vars:
  - `GROQ_API_KEY`, `OPENROUTER_API_KEY`: secret, server only, never `NEXT_PUBLIC_`. Each key set adds that provider to the chain
  - `AI_FALLBACK_ORDER`: optional, e.g. `openrouter,groq`; `AI_PROVIDER` (older) just puts one provider first
  - `GROQ_MODEL`, `OPENROUTER_MODEL`: optional model overrides (`AI_MODEL` applies to the first provider only)
  - `APP_URL`: optional; sent to OpenRouter as `HTTP-Referer` (with `X-Title: Saathi`)
  - `MOCK_AI=1`: canned answers for building and demoing without a key
- Server-side caps: image ≤ 5 MB, history ≤ 6 turns, question ≤ 500 characters, and a simple per-IP rate limit (in-memory token bucket; fine for a demo).
- Don't store images. Add a privacy line in the footer: "Photos are sent to an AI service to be described and are not saved by Saathi."

## 8. Testing
- Unit (Vitest): `image.ts` resize, sentence chunker, voice picker, and schema validation.
- Manual test matrix (record the results in the AI & Dev Log):
  - Android Chrome: camera, TTS in en, hi and mr, STT, and TalkBack.
  - Desktop Chrome/Edge: upload, keyboard-only use, and NVDA or Narrator.
  - Images: an NCERT diagram (heart, leaf, eye), a graph, a text page, a maths equation, a blurry photo, a dark photo and a non-study photo.
- Keep a `/samples` folder of test images so the demo video is repeatable.

## 9. Deployment
1. Push to a GitHub repo (public or private).
2. Import it into Vercel, set the env vars and deploy, which gives `https://saathi-xxx.vercel.app`.
3. Smoke-test the live URL on a phone over mobile data, not just Wi-Fi.
4. Put the link in the PDF and check it in an incognito window.
