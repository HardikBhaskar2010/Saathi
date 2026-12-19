# 02 — Product Spec: Saathi, the AI study companion

## 1. Vision
**Saathi** helps visually impaired and hard-of-hearing school students learn independently. Point a phone at a textbook page or diagram and Saathi reads it, explains it like a tutor, and answers questions by voice, in English, Hindi or Marathi. In class, it captions the teacher live.

**Tagline:** *"Every diagram, explained. Every lecture, captioned. In your language."*

## 2. Target users (personas, for the PDF)

**Priya, 15, Class 10, Pune: blind since birth (primary)**
- Uses TalkBack on an Android phone. Studies from audiobooks and Braille, but the diagrams aren't in either.
- Needs to understand "label the parts of the heart" and "describe this graph" questions before the board exam.
- Prefers Marathi at home and English at school.

**Arjun, 16, Class 11, Mumbai: low vision**
- Can see large high-contrast text and struggles with small print and dense figures.
- Needs zoomable, high-contrast output plus audio.

**Sana, 17, Class 12: hard of hearing (secondary)**
- Misses parts of lectures, and no interpreter is available.
- Needs live captions of the teacher that she can save as notes.

## 3. Core user stories (MVP: must ship)

| # | As a… | I want to… | So that… |
|---|---|---|---|
| U1 | blind student | take or upload a photo of a textbook page and hear it read aloud | I can study printed text without help |
| U2 | blind student | have a **diagram/figure explained** step by step (what it shows, parts, how they connect) | I understand what sighted students see |
| U3 | student | choose **English / हिन्दी / मराठी** for the explanation and the voice | I learn in the language I think in |
| U4 | blind student | **ask follow-up questions by voice** ("what is on the left side?") | I can explore the image like a tutor conversation |
| U5 | blind student | be told if the photo is blurry, dark or cut off, and how to fix it | I can take a usable photo without sighted help |
| U6 | hard-of-hearing student | see **live captions** of what the teacher says, in large text | I don't miss the lecture |
| U7 | any user | control everything by keyboard/screen reader, with large text and high contrast | the app itself is accessible |

## 4. Stretch stories (only if MVP is done and deployed by hour ~14)
- S1 **Quiz me**: Saathi asks 3 spoken questions about the diagram and checks answers (shows "learning", not just "reading").
- S2 **Save notes**: save explanations and captions to a list (localStorage) and download them as a .txt file.
- S3 **Detail levels**: "Quick summary" vs "Explain like a tutor" toggle.
- S4 **Caption translation**: live captions in English, plus a translated line in Hindi/Marathi.
- S5 **Premium voice**: cloud TTS fallback when the device has no Marathi voice.

**Out of scope:** user accounts, databases, native mobile apps, sign-language video generation, Braille output.

## 5. Key screens and flows

The app is a single-page web app with large tap targets and two big modes on the home screen.

### Home
- Two huge buttons: **📷 Explain a page or diagram** and **🎤 Live captions**.
- Language selector (English / हिन्दी / मराठी), remembered across visits.
- Settings: text size (A / A+ / A++), high-contrast theme, speech rate.
- On first load, Saathi speaks a short greeting with instructions. It must be skippable, and it must not autoplay without user interaction where browsers block it: use a big "Start" button.

### Flow A: Explain
1. The user taps **Take photo** (opens the rear camera via `<input type="file" accept="image/*" capture="environment">`) or **Upload**.
2. Saathi says "Looking at your page…". A visible and announced loading state appears (`aria-live`).
3. Saathi returns three parts:
   - **Quality check**: if the photo is bad, give guidance and stop ("The page is cut off on the right. Move the phone back a little.").
   - **Summary**: one or two sentences ("This is a labelled diagram of the human heart with four chambers.").
   - **Full explanation**: structured walk-through. For text, read it. For diagrams, give the overview, then the parts in a logical order (top→bottom, left→right), then the relationships. Don't invent labels it can't see.
4. The response is spoken automatically and shown as large text. Controls: ⏯ Pause/Resume, 🔁 Repeat, ⏩ Speed.
5. **Ask a question**: a 🎤 hold-to-talk button (or a text box). The answer is spoken, and the conversation keeps the image as context.

### Flow B: Live captions
1. Tap **Start captions**. The microphone permission prompt appears.
2. Large scrolling captions appear in real time, with interim text in grey and final text in black or white.
3. Buttons: Pause, Clear, **Save as notes** (download .txt). Captions keep running until stopped and auto-restart if the recognizer times out.

## 6. Accessibility requirements (non-negotiable; this is the product)
- WCAG 2.2 AA: contrast ≥ 4.5:1 (a high-contrast mode at 7:1), visible focus rings, and tap targets ≥ 48px.
- Fully operable by keyboard and by screen reader (TalkBack, VoiceOver, NVDA, Narrator). Use semantic HTML, a proper `<label>` for every control, and `aria-live="polite"` for results and status.
- Don't rely on colour alone. Honour `prefers-reduced-motion`.
- Keyboard shortcuts: Space = pause/resume speech, R = repeat, Q = ask a question (announced in a help dialog).
- App text available in all three languages, at minimum the main buttons and status messages.
- Readable font at 18px or larger; text size scales to 200% without breaking the layout.

## 7. Success criteria for the demo and judging (mapped to the rubric)

| Rubric item | Weight | How Saathi earns it |
|---|---|---|
| Problem Understanding | 15% | Personas, the "diagrams are removed" insight, and an Indian-language focus |
| Innovation & Originality | 20% | *Explains* diagrams (not just OCR), voice follow-ups, framing guidance, tri-lingual |
| Use of Technology / AI | 20% | Multimodal vision LLM, speech-to-text, text-to-speech and translation in one loop; documented prompt engineering |
| Prototype Quality | 20% | Live public URL works on a phone; handles errors; no crashes in the demo |
| Design & UX | 10% | Accessibility-first design, tested with a screen reader |
| Research & Evidence | 10% | Cited stats plus our own survey, interview and blindfold test |
| Pitch & Communication | 5% | A 60–90 s video showing a real diagram being explained in Marathi |

**Demo must-pass checklist**
- [ ] Public HTTPS URL opens on an Android phone in Chrome.
- [ ] A photo of a real NCERT diagram gets an accurate spoken explanation in under 10 s.
- [ ] The same in Hindi and Marathi (text always; voice where the device supports it).
- [ ] A voice follow-up question works.
- [ ] Live captions work for 60 s or more.
- [ ] A blurry photo triggers framing guidance.
- [ ] The app is navigable with TalkBack or Narrator.
