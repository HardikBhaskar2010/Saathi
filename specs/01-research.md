# 01 — Research & Evidence

**Topic:** TC3 – Accessible Everything (ATLAS Hackathon 2026: Prompt to Product)
**Narrowed problem:** Visually impaired (and hard-of-hearing) school students in India cannot access the *diagrams, figures and spoken lectures* that school learning depends on — especially in their own language.
**Working product name:** **Saathi** ("companion") — an AI study companion that sees, reads, explains and captions.

> Rubric weight for this section: **Research & Evidence – 10%**, and it feeds **Problem Understanding – 15%**.
> Rule for the PDF: every number below must be cited with its source and year. Where a source is old, say so — judges reward honesty over inflated numbers.

---

## 1. The size of the problem

### Visual impairment in India
- The **National Blindness & Visual Impairment Survey 2015–19** (Govt. of India, NPCBVI) estimated prevalence across the whole population at **0.36% blindness** and **2.55% visual impairment**. ([PIB, 2022](https://pib.gov.in/PressReleasePage.aspx?PRID=1808234); [NPCBVI report](https://npcbvi.mohfw.gov.in/writeReadData/mainlinkFile/File341.pdf))
- Rough scale for the pitch: 2.55% of ~1.4 billion ≈ **3.5 crore people** with some visual impairment. *(Our own arithmetic — label it as an estimate in the PDF.)*
- Blindness fell 47% between surveys (0.68% → 0.36%), mostly from cataract surgery — but the *students* who remain blind or low-vision still lack learning materials.

### Hearing impairment in India
- Census 2011 counted 2.68 crore people with disabilities, ~19% with hearing disability (≈ 50 lakh). ([PIB, Dec 2024](https://pib.gov.in/PressReleasePage.aspx?PRID=2080565))
- The National Association of the Deaf estimates the real number is closer to **1.8 crore**, because census undercounts. ([NPR, 2018](https://www.npr.org/sections/goatsandsoda/2018/01/14/575921716/a-mom-fights-to-get-an-education-for-her-deaf-daughters))
- **Over 19%** of deaf and hard-of-hearing children were out of school (2014 govt. survey); India has only **~387 schools** for deaf children. ([University of Cambridge, 2025](https://www.cam.ac.uk/research/news/make-indian-sign-language-official-language-and-open-more-schools-for-deaf-and-hard-of-hearing))
- Only **~250 certified ISL interpreters** nationwide (2018 figure — old, flag it); 665 students currently in interpreter/teacher diploma training (2024). ([NPR 2018](https://www.npr.org/sections/goatsandsoda/2018/01/14/575921716/a-mom-fights-to-get-an-education-for-her-deaf-daughters); [PIB 2024](https://pib.gov.in/PressReleasePage.aspx?PRID=2080565))

## 2. The specific gap we attack: diagrams + language

This is our **innovation hook**. Existing tools read *text*. School science, maths and geography are taught through *pictures*.

- Braille textbooks for visually impaired students in India typically contain **only the text — diagrams and pictures are removed**, and educators believe this pushes blind students away from science. ([ThePrint, Raised Lines Foundation / IIT Delhi](https://theprint.in/governance/how-iit-delhi-start-ups-are-helping-draw-visually-impaired-students-into-science/180787))
- A Vidhi Centre for Legal Policy study found **more than half of NCERT e-textbooks on DIKSHA are not accessible** to visually impaired students; of 907 learning activities, more than half were inaccessible — **80% in Mathematics**. ([inkl / Vidhi study](https://www.inkl.com/news/half-of-ncert-e-textbooks-not-accessible-to-visually-impaired-finds-study))
- Braille production can't keep up: estimated need ~27.9 crore pages/year vs capacity ~6.2 crore (Lok Sabha answer, based on 2002 data — old, flag it). One printed page becomes 9–10 Braille pages. ([Lok Sabha](https://eparlib.nic.in/bitstream/123456789/664001/1/18343.pdf); [Scroll](https://scroll.in/article/837457/india-has-designed-a-revolutionary-new-set-of-accessible-school-books-but-printers-come-up-short))
- Because tactile content is scarce, students fall back on audiobooks — which also skip figures. ([Atlantis Press paper](https://www.atlantis-press.com/article/126011501.pdf))

**Problem statement for the PDF (one sentence):**
> A blind Class 10 student in Maharashtra can listen to her science chapter, but not to the diagram of the human heart that the exam asks her to label — and no tool explains it to her in Marathi.

## 3. Existing solutions & our differentiation

| Tool | What it does well | Gap Saathi fills |
|---|---|---|
| **Google Lookout** | Scene/text/currency recognition; lists Hindi & Marathi ([Google](https://support.google.com/accessibility/android/answer/9031274)) | General-purpose; not built to *teach* a diagram step by step or quiz the student |
| **Be My Eyes / Be My AI** | Volunteers in 185 languages; AI descriptions in ~36 languages ([Be My Eyes](https://www.bemyeyes.com/mobile-app)) | Not curriculum-aware; Marathi not confirmed |
| **Microsoft Seeing AI** | Strong English scene/text reading | Indian-language support not confirmed in our search |
| **Envision** | Text reading incl. Hindi (glasses/app) ([MedCity News](https://medcitynews.com/2022/03/envision-aims-to-help-visually-impaired-users-live-independently-with-newly-updated-ai-powered-smart-glasses/)) | Paid hardware focus; reading, not explaining |
| **Braille / tactile books** | Gold standard for touch | Slow, scarce, diagrams usually dropped |

**Saathi's one-line differentiation:**
> Other apps *read* a page. Saathi *teaches* it — it explains diagrams like a patient tutor, in Hindi, Marathi or English, answers follow-up questions by voice, and captions the teacher live for students who can't hear.

## 4. Primary research (do this during the hackathon — it scores)

Spend 30–45 minutes; it directly feeds Research & Evidence and Problem Understanding.
1. **Short Google Form** (5 questions) to classmates/teachers: "Have you studied with a visually or hearing impaired student? What did they struggle with most?" Even 10–15 responses is evidence. Put a chart of results in the PDF.
2. **One conversation** (call/WhatsApp) with a special educator, a blind-school teacher, or an NGO (e.g., a local school for the blind in Mumbai/Pune). One real quote is gold for the pitch.
3. **Test with blindfold**: team members blindfold themselves and try to "read" a textbook diagram using Saathi vs. without it. Time it. Record it — great B-roll for the video.
4. **Screen-reader test**: run the app with Windows Narrator / Android TalkBack and log what worked. Proves accessibility was tested, not assumed.

## 5. Technical research notes

- **Browser speech (free, no key):** Web Speech API — `speechSynthesis` (text-to-speech) and `webkitSpeechRecognition` (speech-to-text, Chrome). Hindi/Marathi voices depend on the device/OS; must wait for `voiceschanged`, filter `getVoices()` by `lang`, and fall back gracefully. ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Web_Speech_API/Using_the_Web_Speech_API); [Chrome blog](https://developer.chrome.com/blog/voice-driven-web-apps-introduction-to-the-web-speech-api?hl=en); [caniuse](https://caniuse.com/web-speech))
- **Vision + explanation:** a multimodal LLM (Claude or Gemini) sees the photo and writes the explanation in the chosen language. Gemini has a free tier for image understanding; exact limits are shown in AI Studio, not published. ([Gemini rate limits](https://ai.google.dev/gemini-api/docs/rate-limits.md.txt))
- **Higher-quality Indian-language voice (optional):** if browser voices for `mr-IN` are missing, a cloud TTS (e.g., ElevenLabs, Google Cloud TTS) can be a fallback. Keep this optional — the core must work for free.

## 6. Risks & honest limitations (put these in the PDF — it shows maturity)
- AI can mis-describe a diagram → Saathi says "I may be wrong; ask me to look again" and never invents labels it can't see.
- Photos taken by a blind user are often blurry/cropped → Saathi gives audio framing guidance ("move the phone left, the page is cut off").
- Privacy: images are sent to an AI provider for processing and not stored by us.
- Not a replacement for Braille/tactile learning or sign-language interpreters — a supplement for the 90% of the time no helper is available.
