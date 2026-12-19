# 04 — Build Plan & Deliverables

**Hard deadline: Sat 20 Dec 2026, 10:00 AM IST.** Aim to submit by **8:30 AM** so there's a buffer for upload problems.

## Timeline (IST, starting ~12:00 PM Fri 19 Dec)

| Time | Milestone | Owner |
|---|---|---|
| 12:00–1:00 PM | Scaffold Next.js app, deploy an empty app to Vercel (**get the public URL working first**), set env keys | Dev |
| 12:00–1:00 PM | Send the survey form; contact a special educator or blind school | Research |
| 1:00–4:00 PM | **M1:** Explain flow end-to-end (photo → API → JSON → TTS) in English | Dev |
| 4:00–6:00 PM | **M2:** Hindi + Marathi (prompts, UI strings, voices + fallback); quality/framing guidance | Dev |
| 6:00–8:00 PM | **M3:** Voice follow-up questions; live captions page | Dev |
| 8:00–9:00 PM | Dinner + **blindfold test** with real NCERT diagrams (record it for B-roll) | All |
| 9:00–11:30 PM | **M4:** Accessibility pass (TalkBack/Narrator, Lighthouse ≥ 95, high contrast, text size), error states, polish | Dev |
| 11:30 PM–1:00 AM | Stretch: Quiz me (S1) or Save notes (S2), **only if M1–M4 are solid on the live URL** | Dev |
| 1:00–6:00 AM | **Sleep in shifts.** Feature freeze at 1:00 AM. | All |
| 6:00–7:30 AM | Record the pitch video; write and assemble the PDF | All |
| 7:30–8:30 AM | Final checks: incognito test of all links, video ≤ 90 s, submit | All |

Rule: **after each milestone, redeploy and test on a phone.** A feature that only works on localhost counts for nothing.

## Deliverable 1: the PDF (one document)

Required by the rules: problem understanding, proposed solution, **public prototype link**, and **AI & Development Log**. Suggested 8–10 pages:

1. **Cover**: Saathi name and logo, tagline, team names, topic **TC3 – Accessible Everything**, the live URL as a large clickable link, and a QR code.
2. **The problem** (Problem Understanding 15%): the Priya story, key stats with citations, and the "diagrams are removed" insight.
3. **Research & evidence** (10%): desk research table, survey results chart, interview quote, and blindfold test results (time and accuracy with and without Saathi).
4. **Existing solutions vs Saathi**: the comparison table from `01-research.md`.
5. **Our solution** (Innovation 20%): features with phone screenshots, the user flow, and why "explaining" beats "reading".
6. **How it works** (Use of AI 20%): architecture diagram, the AI pipeline (vision LLM → structured JSON → speech), prompt-engineering decisions, multilingual handling, and the honesty and safety rules.
7. **Design & accessibility** (10%): WCAG choices, screen-reader testing, high contrast, Lighthouse score screenshot.
8. **Testing & results** (Prototype 20%): test matrix, what worked, known limits.
9. **Impact & next steps**: Braille-display output, offline mode, NCERT partnership, ISL avatar.
10. **AI & Development Log**: see below.
11. **References**: all the source links.

## Deliverable 2: the pitch video (60–90 s, separate file)

| Time | Shot | Voiceover (short) |
|---|---|---|
| 0–10 s | Blindfolded teammate holding a science textbook open at a heart diagram | "This is a diagram of the human heart. Priya will be tested on it in her board exam. She's blind, and her Braille book left it out." |
| 10–20 s | Stat card: "Over half of NCERT e-textbooks are not accessible" | "Millions of Indian students have the text, but not the pictures." |
| 20–50 s | **Live screen-and-hand recording:** photo → Saathi explains the heart in Marathi → a voice follow-up question → answer | "Meet Saathi. It doesn't just read the page; it teaches it, in Marathi, Hindi or English." |
| 50–65 s | Live captions on a teacher speaking; high-contrast mode | "And for students who can't hear, it captions the class live." |
| 65–80 s | Tech flash: vision AI + speech + screen-reader tested | "Built accessibility-first and tested with screen readers." |
| 80–90 s | Logo, URL, tagline | "Saathi. Every diagram explained, in your language." |

Tips: record the phone screen with Android's screen recorder and add captions to the video itself (it's an accessibility product, so the video must be captioned too). Export as MP4 at 1080p and keep it under 90 s.

## Deliverable 3: the AI & Development Log (mandatory)

Keep `specs/05-ai-dev-log.md` updated **as you go**; don't reconstruct it at the end. Paste it into the PDF.
