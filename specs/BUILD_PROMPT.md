# Build prompt: paste this into a new Claude Code session opened in `C:\Users\sneha\Videos\Hackathonn`

---

You are building **Saathi**, an AI study companion for visually impaired and hard-of-hearing Indian school students. It's our entry for the ATLAS Hackathon 2026 (topic TC3 – Accessible Everything). This is a **24-hour hackathon. The hard deadline is 20 Dec 2026, 10:00 AM IST** and the feature freeze is 1:00 AM. Speed and a working **public URL** matter more than anything else.

## Read first (the source of truth)
Read all of these before writing code. Follow them; don't redesign the product.
- `specs/01-research.md`: problem, evidence, competitors
- `specs/02-product-spec.md`: users, MVP stories U1–U7, flows, accessibility requirements, demo checklist
- `specs/03-technical-spec.md`: stack, file layout, API contract, prompt design, speech details, security
- `specs/04-build-plan-and-deliverables.md`: milestones M1–M4 and timeline
- `specs/05-ai-dev-log.md`: **append a row after every milestone** (prompt, what you produced, what changed). This log is a required judging document.

## Use these globally installed skills (invoke them with the Skill tool at the right moment)
1. **`claude-api`**: load it **before** writing any LLM code. Use it for the current SDK usage, the model ID (`claude-sonnet-5-5` unless the skill says otherwise), image input format and structured JSON output. Don't write API code from memory.
2. **`frontend-design`** (or **`impeccable`**): load it before building the UI. The design direction is calm, warm and high-contrast, with huge tap targets. It's an accessibility product, so clarity beats decoration. Make it look designed, not generated.
3. **`web-design-guidelines`**: run it as an accessibility and UX review after M2 and again after M4. Fix everything it flags at WCAG AA level.
4. **`ponytail`**: keep it lean. Write the smallest code that fully meets the spec. No accounts, no database, no extra libraries beyond Next.js, Tailwind, zod and the AI SDK.
5. **`run`**: after each milestone, launch the app and verify the flow really works (screenshot it). Use the built-in browser.
6. **`break-ui`**: after M4, try to break the UI (bad images, no mic permission, missing voices, slow network, tiny screen) and fix what breaks.
7. **`code-review`** or **`ponytail-review`**: a quick review before the final deploy, especially for leaked keys and unhandled errors.
8. Optional, only if the MVP is deployed and solid: **`elevenlabs:text-to-speech`** for a cloud Marathi voice fallback (stretch S5).

Do **not** use the `gsd-*` planning workflows. The specs are already written, and there's no time for planning ceremony.

## How to work
1. Keep a task list. Milestones are **M0 → M1 → M2 → M3 → M4**, then stretch.
   - **M0:** scaffold Next.js (App Router, TypeScript, Tailwind) in the current folder, add `.gitignore` (including `.env*`), `git init`, and make the first commit. Then ask the user to (a) create a GitHub repo and a Vercel project, or log in to the Vercel CLI themselves, and (b) put `ANTHROPIC_API_KEY` (and optionally `GEMINI_API_KEY`) in `.env.local` and in Vercel env vars. **Never ask for, print or commit keys.** Deploy a hello-world page and confirm the public HTTPS URL works **before** building features.
   - **M1:** Explain flow in English: photo/upload → resize → `POST /api/explain` → strict-JSON response → spoken with chunked TTS, plus Pause/Repeat/Speed controls.
   - **M2:** Hindi and Marathi: prompts, `lib/i18n.ts` UI strings, voice picking with fallback, `<html lang>` switching, and quality/framing guidance for bad photos.
   - **M3:** Voice follow-up questions (push-to-talk, history ≤ 6 turns) and the live captions page (continuous, interim results, auto-restart, save as .txt).
   - **M4:** Accessibility and polish: TalkBack/Narrator-friendly, a single `aria-live` announcer, focus management, high-contrast and text-size settings, keyboard shortcuts, friendly error states, Lighthouse Accessibility ≥ 95.
   - **Stretch** (only after M4 is live): S1 Quiz me, S2 Save notes, S3 detail toggle.
2. **After every milestone:** commit, deploy, test the live URL, and add a row to `specs/05-ai-dev-log.md`. Also log every system-prompt change in its "Prompt-engineering iterations" table.
3. Put 6–8 test images in `/samples`: NCERT-style heart, leaf, eye, a line graph, a text page, an equation, a blurry photo and a non-study photo. Keep `/samples` out of the deployed bundle unless it's needed for the demo.
4. If something blocks you for more than 20 minutes (a quota, a voice, a browser quirk), choose the simpler fallback in the spec and move on. Note it in the log.
5. When M4 is live, give the user: the public URL, a 5-line demo script for the pitch video, a list of what was tested on which device, and any known limitations for the PDF.

## Definition of done
Everything in the **Demo must-pass checklist** in `specs/02-product-spec.md` is ticked **on the public URL on an Android phone**, the AI & Dev Log is up to date, and no secrets are in git.
