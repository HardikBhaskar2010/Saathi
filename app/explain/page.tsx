"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useApp } from "@/components/AppProvider";
import { PageHeader, PrivacyNote } from "@/components/Controls";
import { Quiz } from "@/components/Quiz";
import {
  CameraIcon,
  KeyboardIcon,
  MicIcon,
  PauseIcon,
  PlayIcon,
  RepeatIcon,
  SendIcon,
  SpeedIcon,
  StopIcon,
  UploadIcon,
} from "@/components/Icons";
import { prepareImage } from "@/lib/image";
import type { ExplainResult, Lang } from "@/lib/schema";
import { listen, sttSupported } from "@/lib/speech/stt";
import { pickVoice, speaker, type SpeakState } from "@/lib/speech/tts";

type Turn = { role: "user" | "assistant"; text: string };

// "Quiz me" said (or typed) instead of a question opens the quiz, which saves an AI call.
// Matched in every language, because speech recognition in hi-IN/mr-IN sometimes writes English words in Latin script.
const QUIZ_PHRASES = ["quiz me", "quiz", "क्विज़", "क्विज", "क्विज़ मी", "मुझसे सवाल पूछो", "मुझसे सवाल पूछिए", "क्विझ", "मला प्रश्न विचारा"];
const normalise = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/\u093C/g, "") // nukta: ज़ and ज are both said "z" by recognisers
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, " ") // punctuation, incl. । and ?
    .replace(/\s+/g, " ")
    .trim();
const QUIZ_SET = new Set(QUIZ_PHRASES.map(normalise));
// Only a short command counts, so a real question such as "what is a quiz about the heart?" still goes to the AI.
const isQuizCommand = (text: string) => {
  const n = normalise(text);
  return QUIZ_SET.has(n) || QUIZ_SET.has(n.replace(/^(please|plz) |( please| plz)$/g, ""));
};
type Phase = "idle" | "loading" | "done" | "error";
const RATES = [0.8, 1, 1.2, 1.4];

async function callExplain(body: object, onBusy: () => void): Promise<ExplainResult> {
  for (let attempt = 0; ; attempt++) {
    let res: Response;
    try {
      res = await fetch("/api/explain", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(58_000), // slow network: fail with a clear message instead of spinning forever
      });
    } catch {
      throw new Error("network");
    }
    if (res.status === 429 && attempt === 0) {
      onBusy();
      await new Promise((r) => setTimeout(r, 2000));
      continue;
    }
    if (res.status === 413) throw new Error("too_large");
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(["no_key", "no_credit", "busy"].includes(data.error) ? data.error : "provider");
    }
    return res.json();
  }
}

export default function ExplainPage() {
  const { t, settings, update, announce } = useApp();
  const { lang, rate, detail } = settings;

  const cameraRef = useRef<HTMLInputElement>(null);
  const uploadRef = useRef<HTMLInputElement>(null);
  const resultHeading = useRef<HTMLHeadingElement>(null);
  const askButton = useRef<HTMLButtonElement>(null);
  const answerRef = useRef<HTMLLIElement>(null);
  const stopListening = useRef<(() => void) | null>(null);
  const helpRef = useRef<HTMLDialogElement>(null);
  // bumps on every new photo / language / question so late responses are dropped
  const requestId = useRef(0);

  const [image, setImage] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState("");
  const [result, setResult] = useState<ExplainResult | null>(null);
  const [resultLang, setResultLang] = useState<Lang>(lang);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [asking, setAsking] = useState(false);
  const [listening, setListening] = useState(false);
  const [heard, setHeard] = useState("");
  const [question, setQuestion] = useState("");
  const [askNote, setAskNote] = useState("");
  const [speech, setSpeech] = useState<SpeakState>("idle");
  const [voiceMatch, setVoiceMatch] = useState<"exact" | "hindi" | "none">("exact");
  // a fresh quiz for every new explanation (new photo or language)
  const [resultSeq, setResultSeq] = useState(0);
  // bumping this starts the Quiz component, like pressing its button
  const [quizSignal, setQuizSignal] = useState(0);
  const canQuiz = phase === "done" && !!result?.quality.ok && !!result.explanation;

  useEffect(() => speaker.subscribe(setSpeech), []);
  useEffect(
    () => () => {
      speaker.stop();
      requestId.current++;
      stopListening.current?.();
    },
    [],
  );
  useEffect(() => {
    // voices load asynchronously; re-check shortly after mount and when the language changes
    const check = () => setVoiceMatch(pickVoice(lang).match);
    check();
    const id = setTimeout(check, 800);
    return () => clearTimeout(id);
  }, [lang]);

  const say = useCallback((text: string) => speaker.speak(text, lang, rate), [lang, rate]);

  const errorText = (code: string) =>
    code === "network" ? t.errNetwork : code === "too_large" ? t.errTooLarge : code === "image" ? t.errImage : code === "no_key" ? t.errNoKey : code === "no_credit" ? t.errNoCredit : code === "busy" ? t.busy : t.errProvider;

  const explain = useCallback(
    async (img: string, forLang: Lang) => {
      const id = ++requestId.current;
      setPhase("loading");
      setError("");
      setResult(null);
      setTurns([]);
      announce(t.looking);
      say(t.looking);
      try {
        const r = await callExplain({ image: img, lang: forLang, detail }, () => announce(t.busy));
        if (id !== requestId.current) return;
        setResult(r);
        setResultLang(forLang);
        setResultSeq((n) => n + 1);
        setPhase("done");
        const spoken = r.quality.ok ? `${r.title}. ${r.summary} ${r.explanation}` : `${t.retake}. ${r.quality.guidance}`;
        speaker.speak(spoken, forLang, rate);
        requestAnimationFrame(() => resultHeading.current?.focus());
      } catch (e) {
        if (id !== requestId.current) return;
        const msg = errorText(e instanceof Error ? e.message : "");
        setError(msg);
        setPhase("error");
        announce(msg);
        say(msg);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [announce, detail, rate, say, t],
  );

  // Switching language with a page loaded (or while it was loading) re-explains it in the new language.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- re-run the request for the new language
    if (image && phase === "done" && resultLang !== lang) explain(image, lang);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang, resultLang, phase]);

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    speaker.stop();
    let img: string;
    try {
      img = await prepareImage(file);
    } catch {
      const msg = t.errImage;
      setError(msg);
      setPhase("error");
      announce(msg);
      say(msg);
      return;
    }
    setImage(img);
    setAsking(false);
    setPreview(`data:image/jpeg;base64,${img}`);
    explain(img, lang);
  };

  const ask = useCallback(
    async (q: string) => {
      const text = q.trim();
      if (!text || !image) return;
      if (canQuiz && isQuizCommand(text)) {
        setQuestion("");
        setAskNote("");
        setQuizSignal((n) => n + 1);
        return;
      }
      const id = ++requestId.current;
      speaker.stop();
      setAsking(true);
      setAskNote("");
      const history = turns.slice(-6);
      setTurns((ts) => [...ts, { role: "user", text }]);
      announce(t.thinking);
      try {
        const r = await callExplain(
          { image, lang, detail, question: text, history },
          () => announce(t.busy),
        );
        if (id !== requestId.current) return;
        const answer = r.answer || r.summary;
        setTurns((ts) => [...ts, { role: "assistant", text: answer }]);
        say(answer);
        requestAnimationFrame(() => answerRef.current?.focus());
      } catch (e) {
        if (id !== requestId.current) return;
        const msg = errorText(e instanceof Error ? e.message : "");
        setAskNote(msg);
        announce(msg);
        say(msg);
      } finally {
        setAsking(false);
        setQuestion("");
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [announce, canQuiz, detail, image, lang, say, t, turns],
  );

  const toggleListen = useCallback(() => {
    if (listening) {
      stopListening.current?.();
      return;
    }
    if (!sttSupported()) {
      setAskNote(t.noStt);
      announce(t.noStt);
      return;
    }
    speaker.stop(); // don't transcribe ourselves
    setHeard("");
    setAskNote("");
    setListening(true);
    announce(t.listening);
    let finalText = "";
    stopListening.current = listen({
      lang,
      continuous: false,
      onText: (text, isFinal) => {
        setHeard(text);
        if (isFinal) finalText = text;
      },
      onError: (err) => {
        const msg = err === "not-allowed" ? t.noMic : err === "no-speech" ? t.noSpeech : t.noStt;
        setAskNote(msg);
        announce(msg);
      },
      onStop: () => {
        setListening(false);
        stopListening.current = null;
        if (finalText) ask(finalText);
      },
    });
  }, [announce, ask, lang, listening, t]);

  // Keyboard shortcuts: Space pause/resume, R repeat, Q ask, Z quiz me, ? help.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (el.closest("input, textarea, select, [contenteditable]")) return;
      if (e.key === "?") {
        e.preventDefault();
        helpRef.current?.showModal();
        return;
      }
      if (phase !== "done") return;
      if (e.key === " " && !el.closest("button, a, summary, label")) {
        e.preventDefault();
        speaker.toggle();
      } else if (e.key === "r" || e.key === "R") {
        speaker.repeat();
      } else if ((e.key === "q" || e.key === "Q") && result?.quality.ok) {
        e.preventDefault();
        askButton.current?.focus();
        toggleListen();
      } else if ((e.key === "z" || e.key === "Z") && canQuiz) {
        e.preventDefault();
        stopListening.current?.();
        setQuizSignal((n) => n + 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [canQuiz, phase, result, toggleListen]);

  const cycleRate = () => {
    const next = RATES[(RATES.indexOf(rate) + 1) % RATES.length] ?? 1;
    update({ rate: next });
    speaker.setRate(next);
    announce(`${t.speed} ${next}×`);
  };

  const btn = "clay-btn min-h-14 px-4 text-lg leading-tight font-semibold break-words";
  const dockFloating = settings.scale === 1;

  return (
    <main
      id="main"
      className={`mx-auto w-full max-w-2xl px-5 pt-8 sm:px-8 sm:pt-12 ${phase === "done" && dockFloating ? "pb-40" : "pb-14"}`}
    >
      <PageHeader title={t.explainTitle} />

      {/* Capture */}
      <section aria-label={t.takePhoto} className="clay p-5 sm:p-7">
        <p className="max-w-[48ch] text-lg">{t.photoTip}</p>
        <div className="mt-5 grid gap-4 sm:grid-cols-[1.4fr_1fr]">
          <button
            type="button"
            onClick={() => cameraRef.current?.click()}
            disabled={phase === "loading"}
            className="clay-btn clay-accent flex min-h-24 items-center justify-center gap-3 px-5 text-2xl font-extrabold"
          >
            <CameraIcon className="size-9 shrink-0" />
            <span>{phase === "done" || phase === "error" ? t.newPhoto : t.takePhoto}</span>
          </button>
          <button
            type="button"
            onClick={() => uploadRef.current?.click()}
            disabled={phase === "loading"}
            className={`${btn} flex min-h-24 items-center justify-center gap-3 text-xl`}
          >
            <UploadIcon className="size-8 shrink-0" />
            <span>{t.upload}</span>
          </button>
        </div>
        <input
          ref={cameraRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(e) => {
            onFile(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <input
          ref={uploadRef}
          type="file"
          accept="image/*"
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(e) => {
            onFile(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </section>

      {lang !== "en" && voiceMatch !== "exact" && (
        <p className="clay-well mt-6 p-4 text-base">
          {voiceMatch === "hindi" ? t.hindiVoice : t.noVoice}{" "}
          <a
            className="font-semibold underline underline-offset-4"
            href="https://support.google.com/accessibility/android/answer/6006983"
            target="_blank"
            rel="noreferrer"
          >
            {t.installVoice}
          </a>
        </p>
      )}

      {/* Status */}
      {phase === "loading" && (
        <div className="clay mt-8 flex items-center gap-5 p-6" aria-hidden="true">
          <span className="dots flex gap-2 text-board">
            <span />
            <span />
            <span />
          </span>
          <span className="text-xl font-semibold">{t.looking}</span>
        </div>
      )}
      {phase === "error" && (
        <p role="alert" className="clay mt-8 bg-danger-bg p-6 text-xl font-semibold text-danger">
          {error}
        </p>
      )}

      {/* Result */}
      {phase === "done" && result && (
        <article className="mt-8" lang={resultLang} aria-labelledby="result-h">
          <div className="clay p-5 sm:p-7">
            <div className="flex items-start gap-4">
              {preview && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={preview}
                  alt=""
                  width={80}
                  height={80}
                  className="clay-well size-16 shrink-0 object-cover p-1 sm:size-20"
                />
              )}
              <h2 id="result-h" ref={resultHeading} tabIndex={-1} className="text-[clamp(1.5rem,5vw,2rem)] leading-tight font-extrabold">
                {result.quality.ok ? result.title : t.retake}
              </h2>
            </div>

            {!result.quality.ok ? (
              <div className="mt-5">
                <p className="text-2xl leading-snug font-semibold">{result.quality.guidance}</p>
                {result.summary && <p className="mt-3 text-lg text-muted">{result.summary}</p>}
              </div>
            ) : (
              <>
                <section className="mt-6">
                  <h3 className="text-lg font-extrabold text-muted">{t.summary}</h3>
                  <p className="mt-1 text-2xl leading-snug">{result.summary}</p>
                </section>
                <section className="mt-7">
                  <h3 className="text-lg font-extrabold text-muted">{t.explanation}</h3>
                  <div className="mt-2 max-w-[65ch] space-y-4 text-xl">
                    {result.explanation
                      .split(/\n\s*\n/)
                      .filter(Boolean)
                      .map((p, i) => (
                        <p key={i}>{p}</p>
                      ))}
                  </div>
                </section>
                {result.keyTerms.length > 0 && (
                  <section className="mt-7">
                    <h3 className="text-lg font-extrabold text-muted">{t.keyTerms}</h3>
                    <dl className="mt-3 grid gap-3 sm:grid-cols-2">
                      {result.keyTerms.map((k) => (
                        <div key={k.term} className="clay-well p-4 text-lg">
                          <dt className="font-extrabold">{k.term}</dt>
                          <dd>{k.meaning}</dd>
                        </div>
                      ))}
                    </dl>
                  </section>
                )}
                <p className="mt-7 text-base text-muted">{t.aiWarning}</p>
              </>
            )}
          </div>

          {/* Speech controls: a floating dock within thumb reach at normal text size, inline when text is enlarged. */}
          <div
            className={
              dockFloating
                ? "fixed inset-x-0 bottom-0 z-20 px-4 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))]"
                : "mt-6"
            }
          >
            <div
              role="group"
              aria-label={t.speechControls}
              className={`mx-auto max-w-2xl ${
                dockFloating
                  ? "clay grid grid-cols-3 gap-2 p-2 [&>button]:min-h-16 [&>button]:flex-col [&>button]:gap-0.5 [&>button]:px-1 [&>button]:text-base sm:[&>button]:flex-row sm:[&>button]:gap-2 sm:[&>button]:text-lg"
                  : "flex flex-wrap gap-3 [&>button]:flex-1 [&>button]:basis-[6.5rem]"
              }`}
            >
              <button type="button" className={`${btn} flex items-center justify-center gap-2`} onClick={() => speaker.toggle()} aria-keyshortcuts="Space">
                {speech === "speaking" ? <PauseIcon className="size-6 shrink-0" /> : <PlayIcon className="size-6 shrink-0" />}
                <span>{speech === "speaking" ? t.pause : t.resume}</span>
              </button>
              <button type="button" className={`${btn} flex items-center justify-center gap-2`} onClick={() => speaker.repeat()} aria-keyshortcuts="R">
                <RepeatIcon className="size-6 shrink-0" />
                <span>{t.repeat}</span>
              </button>
              <button type="button" className={`${btn} flex items-center justify-center gap-2`} onClick={cycleRate}>
                <SpeedIcon className="size-6 shrink-0" />
                <span className="tabular-nums">
                  {t.speed} {rate}×
                </span>
              </button>
            </div>
          </div>

          {result.quality.ok && (
            /* Follow-up questions */
            <section className="clay mt-8 p-5 sm:p-7" aria-labelledby="ask-h">
              <h3 id="ask-h" className="text-2xl font-extrabold">
                {t.ask}
              </h3>
              {turns.length > 0 && (
                <ol className="mt-5 space-y-4">
                  {turns.map((turn, i) => (
                    <li
                      key={i}
                      ref={i === turns.length - 1 && turn.role === "assistant" ? answerRef : undefined}
                      tabIndex={-1}
                      className={
                        turn.role === "assistant"
                          ? "clay clay-board mr-4 p-4 text-lg sm:mr-10"
                          : "clay-well ml-8 p-4 text-lg sm:ml-16"
                      }
                    >
                      <span className="font-extrabold">{turn.role === "user" ? t.you : t.saathi}: </span>
                      {turn.text}
                    </li>
                  ))}
                </ol>
              )}
              <button
                ref={askButton}
                type="button"
                onClick={toggleListen}
                disabled={asking}
                aria-pressed={listening}
                aria-keyshortcuts="Q"
                className={`clay-btn mt-6 flex min-h-24 w-full items-center justify-center gap-3 px-5 text-2xl font-extrabold ${listening ? "clay-accent listening" : "clay-board"}`}
              >
                {listening ? <StopIcon className="size-8 shrink-0" /> : <MicIcon className="size-9 shrink-0" />}
                <span>{listening ? t.askStop : t.ask}</span>
              </button>
              {listening && (
                <p className="mt-4 text-xl" aria-hidden="true">
                  {heard || t.listening}
                </p>
              )}
              {asking && (
                <p className="mt-4 flex items-center gap-3 text-lg font-semibold">
                  <span className="dots flex gap-1.5 text-board" aria-hidden="true">
                    <span />
                    <span />
                    <span />
                  </span>
                  {t.thinking}
                </p>
              )}
              {askNote && <p className="mt-4 text-lg font-semibold text-danger">{askNote}</p>}
              <form
                className="mt-6 flex gap-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  ask(question);
                }}
              >
                <label className="sr-only" htmlFor="question">
                  {t.typeQuestion}
                </label>
                <input
                  id="question"
                  name="question"
                  autoComplete="off"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  maxLength={500}
                  placeholder={t.typeQuestion}
                  className="clay-well min-h-14 min-w-0 flex-1 px-4 text-lg text-ink placeholder:text-muted"
                />
                <button type="submit" disabled={asking || !question.trim()} className={`${btn} flex items-center gap-2`}>
                  <SendIcon className="size-6 shrink-0" />
                  <span className="max-sm:sr-only">{t.send}</span>
                </button>
              </form>
            </section>
          )}

          {result.quality.ok && result.explanation && <Quiz key={resultSeq} result={result} lang={resultLang} rate={rate} startSignal={quizSignal} />}
        </article>
      )}

      <button
        type="button"
        onClick={() => helpRef.current?.showModal()}
        className="mt-10 hidden min-h-12 items-center gap-2 font-semibold underline underline-offset-4 sm:inline-flex"
        aria-keyshortcuts="?"
      >
        <KeyboardIcon className="size-6" />
        {t.shortcuts}
      </button>
      <dialog
        ref={helpRef}
        aria-labelledby="help-h"
        className="clay m-auto w-[min(28rem,calc(100%-2rem))] p-7 text-ink backdrop:bg-black/50"
      >
        <h2 id="help-h" className="text-2xl font-extrabold">
          {t.shortcuts}
        </h2>
        <ul className="mt-4 space-y-2 text-lg">
          {t.shortcutsList.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ul>
        <form method="dialog">
          <button className={`${btn} mt-6 w-full`} autoFocus>
            {t.close}
          </button>
        </form>
      </dialog>

      <PrivacyNote />
    </main>
  );
}
