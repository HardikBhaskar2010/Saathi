# 06 — Hand-over: live URL, go-live steps, demo and test scripts

**Public URL:** https://saathi-swart-eight.vercel.app
Auto-deploys on every push to `main` of github.com/HardikBhaskar2010/Saathi.
**Live on real AI since 19 Dec, 5 pm:** Groq `qwen/qwen3.8-27b` (free tier). `MOCK_AI` has been removed from Vercel. To switch back to canned answers (for example if the daily quota runs out during the demo), set `MOCK_AI=1` in Vercel and redeploy.

## AI fallback chain (since 20 Dec)
Saathi tries **Groq first (free)**, then **OpenRouter `google/gemini-3.5-flash-lite` (paid, a few paise a photo)** whenever Groq is rate-limited for more than about 5 s, errors, times out or returns bad JSON. So judges opening the link together no longer see "busy" once OpenRouter has credit.
- **To turn the fallback on:** in Vercel → `saathi` → Settings → Environment Variables (Production), make sure `OPENROUTER_API_KEY` holds a key from an OpenRouter account with credit (about $5 is plenty), keep `GROQ_API_KEY`, then redeploy. Nothing else is required. `AI_PROVIDER=groq` can stay; it simply keeps Groq first.
- Without OpenRouter credit the chain degrades to Groq alone: OpenRouter's "no credit" reply is skipped for 10 minutes and the student hears "busy" only if Groq is busy too.
- To check which provider answered: Vercel → Logs, lines starting `[ai]`, or the `provider` field of the `/api/explain` response in the browser's Network tab.

## Go live with real AI (OpenRouter or Groq)
**Free option (in use, tested 19 Dec): Groq.** Free limits for `qwen/qwen3.8-27b`: 100 requests/day and 8000 tokens/min (about 2 photos/min), so **save the daily quota for the demo**. Create a free key at console.groq.com (no card), set `GROQ_API_KEY` (plus `AI_PROVIDER=groq` if an OpenRouter key is also set). On 19 Dec, OpenRouter's free vision models returned 429/503 on every try, and its paid models need credit.

1. Vercel → project `saathi` → Settings → Environment Variables (Production):
   - OpenRouter (default): add `OPENROUTER_API_KEY`. Optionally set `AI_PROVIDER=openrouter` and `AI_MODEL`.
   - Or Groq: add `AI_PROVIDER=groq` and `GROQ_API_KEY`.
2. In the same place, **delete `MOCK_AI`**.
3. Redeploy: push any commit, or run `vercel deploy --prod`.
4. Locally: put the same vars in `.env.local` and **remove the `MOCK_AI=1` line**, or local runs will stay on mock.

### Model choice and trade-offs (checked against the live model lists, 19 Dec 2026)
| Provider | Default model | Why | Trade-off |
|---|---|---|---|
| OpenRouter | `google/gemini-3.5-flash-lite` | Vision, strong Hindi/Marathi Devanagari, supports strict JSON schema; about $0.30 in / $2.50 out per million tokens (a few paise per photo) | Needs a few dollars of OpenRouter credit |
| OpenRouter (free) | `google/gemma-4-31b-it:free` (set `AI_MODEL`) | Zero cost, vision, JSON mode | Rate-limited (429s show "Saathi is busy"); weaker Marathi; no strict schema, so it relies on the zod check and one repair retry |
| Groq | `qwen/qwen3.8-27b` | Very fast; the model Groq's vision docs use now (Llama 4 Scout was deprecated 17 Jul 2026) | Free tier is rate-limited; Devanagari quality unverified; may reject `json_schema` (the code falls back to JSON mode) and may emit `<think>` blocks (stripped before parsing) |
5. Before the demo, run all images in `/samples` in en, hi and mr. Time each run (target under 10 s), and check that `blurry`, `dark` and `non-study` give retake guidance. Log every prompt change as v2, v3… in `05-ai-dev-log.md`.

## Android test script (one step per must-pass item)
| # | Checklist item | Do this on the phone (Chrome, mobile data) | Pass if |
|---|---|---|---|
| 1 | Public URL opens | Open the URL above | Home loads, with two big buttons |
| 2 | Diagram explained under 10 s | Explain → Take photo → photograph an NCERT heart diagram | Spoken explanation starts within about 10 s and the labels are right |
| 3 | Hindi and Marathi | Switch the language to हिन्दी, then मराठी, on the same page | The text re-explains in that language; you hear a voice, or a "no voice" notice appears |
| 4 | Voice follow-up | Tap "Ask a question", say "What is on the left side?" | The answer is spoken and shown in the thread |
| 5 | Captions 60 s+ | Live captions → Start, then talk for more than 60 s with pauses | Captions keep flowing after silences; Save as notes downloads a .txt |
| 6 | Blurry photo | Take a deliberately shaky or close-up photo | You hear "Retake the photo" with one concrete instruction |
| 7 | TalkBack | Turn on TalkBack and do steps 2 and 4 by swiping and double-tapping | Every button is announced with its name; focus lands on the result heading. **Watch for TalkBack and Saathi's voice talking over each other.** If that's bad, add an "auto-read" setting |

Marathi voice missing? Settings → System → Languages → Text-to-speech → Google → install voice data → Marathi.

## 5-line demo script (pitch video)
1. A blindfolded student holds a Class 10 science book open at the heart diagram: "Priya is blind, and her Braille book left this out."
2. Tap **Explain a page**, take the photo; Saathi says "Looking at your page…" and explains the heart in **Marathi**.
3. Tap **Ask a question**: "डाव्या बाजूला काय आहे?" ("What is on the left side?"); Saathi answers by voice.
4. Show a blurry photo; Saathi says how to hold the phone. Then the **Live captions** screen in high contrast while a teacher talks.
5. End card: "Saathi: every diagram explained, in your language." Then the URL and QR code.

## Tested so far
See the Testing log in `05-ai-dev-log.md`. All of it was in Chromium (the desktop browser pane, including a 320 px viewport) and with Lighthouse, in mock mode. No real AI run and no Android device tests yet.

## Known limitations (for the PDF)
- Speech quality depends on the voices installed on the device. Marathi falls back to a Hindi voice, or to text only.
- Voice input and captions work in Chrome and Edge only (Web Speech API), not Firefox. Some Safari versions are partial.
- The rate limit is in memory for each server instance: fine for a demo, not for scale.
- The AI can misread a diagram. Saathi says so and never invents labels it can't see, but it is a supplement to Braille and tactile material, not a replacement.
- The images in `/samples` are synthetic stand-ins; use real NCERT photos for the demo.
- The AI provider is OpenRouter or Groq (OpenAI-compatible API). Model availability changes often, so recheck the defaults before the demo.
- Stretch S3 (Quick summary vs Explain like a tutor) shipped as a setting. S1 (Quiz) and S2 (Save notes for explanations) were not built.
