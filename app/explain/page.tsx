"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useApp } from "@/components/AppProvider";
import { PageHeader, PrivacyNote } from "@/components/Controls";
import { prepareImage } from "@/lib/image";
import type { ExplainResult, Lang } from "@/lib/schema";
import { listen, sttSupported } from "@/lib/speech/stt";
import { pickVoice, speaker, type SpeakState } from "@/lib/speech/tts";

type Turn = { role: "user" | "assistant"; text: string };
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
    [announce, detail, image, lang, say, t, turns],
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

  // Keyboard shortcuts: Space pause/resume, R repeat, Q ask, ? help.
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
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, result, toggleListen]);

  const cycleRate = () => {
    const next = RATES[(RATES.indexOf(rate) + 1) % RATES.length] ?? 1;
    update({ rate: next });
    speaker.setRate(next);
    announce(`${t.speed} ${next}×`);
  };

  const btn = "min-h-14 rounded-xl border-2 border-ink bg-surface px-3 text-lg leading-tight font-semibold break-words disabled:opacity-50";

  return (
    <main id="main" className="mx-auto max-w-2xl px-5 pt-6 pb-10">
      <PageHeader title={t.explainTitle} />

      {/* Capture */}
      <section aria-label={t.takePhoto} className="space-y-3">
        <p className="text-lg">{t.photoTip}</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => cameraRef.current?.click()}
            disabled={phase === "loading"}
            className="min-h-20 rounded-2xl bg-accent px-4 text-2xl font-extrabold text-accent-ink shadow-[0_5px_0_var(--ink)] active:translate-y-1 active:shadow-none disabled:opacity-60"
          >
            {phase === "done" || phase === "error" ? t.newPhoto : t.takePhoto}
          </button>
          <button type="button" onClick={() => uploadRef.current?.click()} disabled={phase === "loading"} className={`${btn} min-h-20 text-xl`}>
            {t.upload}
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
        <p className="mt-4 rounded-xl border-2 border-line bg-surface p-3 text-base">
          {voiceMatch === "hindi" ? t.hindiVoice : t.noVoice}{" "}
          <a
            className="font-semibold underline"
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
        <div className="mt-8 flex items-center gap-4 rounded-2xl border-2 border-line bg-surface p-5" aria-hidden="true">
          <span className="size-8 shrink-0 animate-spin rounded-full border-4 border-line border-t-ink" />
          <span className="text-xl font-semibold">{t.looking}</span>
        </div>
      )}
      {phase === "error" && (
        <p role="alert" className="mt-8 rounded-2xl border-2 border-danger bg-surface p-5 text-xl font-semibold text-danger">
          {error}
        </p>
      )}

      {/* Result */}
      {phase === "done" && result && (
        <article className="mt-8" lang={resultLang} aria-labelledby="result-h">
          <div className="flex gap-4">
            {preview && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={preview} alt="" width={96} height={96} className="hidden size-24 shrink-0 rounded-xl border-2 border-line object-cover sm:block" />
            )}
            <h2 id="result-h" ref={resultHeading} tabIndex={-1} className="text-3xl leading-tight font-extrabold">
              {result.quality.ok ? result.title : t.retake}
            </h2>
          </div>

          <div
            className={`${settings.scale === 1 ? "sticky top-0 z-10" : ""} -mx-5 mt-4 flex flex-wrap gap-2 bg-paper px-5 py-3 [&>button]:flex-1 [&>button]:basis-[6rem]`}
            role="group"
            aria-label={t.speechControls}
          >
            <button type="button" className={btn} onClick={() => speaker.toggle()} aria-keyshortcuts="Space">
              {speech === "speaking" ? t.pause : t.resume}
            </button>
            <button type="button" className={btn} onClick={() => speaker.repeat()} aria-keyshortcuts="R">
              {t.repeat}
            </button>
            <button type="button" className={btn} onClick={cycleRate}>
              {t.speed} {rate}×
            </button>
          </div>

          {!result.quality.ok ? (
            <div className="mt-4 rounded-2xl border-2 border-ink bg-surface p-5 text-2xl leading-snug font-semibold">
              <p>{result.quality.guidance}</p>
              {result.summary && <p className="mt-3 text-lg font-normal">{result.summary}</p>}
            </div>
          ) : (
            <>
              <section className="mt-4">
                <h3 className="text-xl font-extrabold">{t.summary}</h3>
                <p className="mt-1 text-2xl leading-snug">{result.summary}</p>
              </section>
              <section className="mt-6">
                <h3 className="text-xl font-extrabold">{t.explanation}</h3>
                <div className="mt-1 max-w-[65ch] space-y-4 text-xl">
                  {result.explanation
                    .split(/\n\s*\n/)
                    .filter(Boolean)
                    .map((p, i) => (
                      <p key={i}>{p}</p>
                    ))}
                </div>
              </section>
              {result.keyTerms.length > 0 && (
                <section className="mt-6">
                  <h3 className="text-xl font-extrabold">{t.keyTerms}</h3>
                  <dl className="mt-2 space-y-2 text-lg">
                    {result.keyTerms.map((k) => (
                      <div key={k.term}>
                        <dt className="inline font-extrabold">{k.term}: </dt>
                        <dd className="inline">{k.meaning}</dd>
                      </div>
                    ))}
                  </dl>
                </section>
              )}
              <p className="mt-6 text-base text-muted">{t.aiWarning}</p>

              {/* Follow-up questions */}
              <section className="mt-8 rounded-2xl border-2 border-line bg-surface p-5" aria-labelledby="ask-h">
                <h3 id="ask-h" className="text-2xl font-extrabold">
                  {t.ask}
                </h3>
                {turns.length > 0 && (
                  <ol className="mt-4 space-y-3">
                    {turns.map((turn, i) => (
                      <li
                        key={i}
                        ref={i === turns.length - 1 && turn.role === "assistant" ? answerRef : undefined}
                        tabIndex={-1}
                        className={turn.role === "assistant" ? "rounded-xl bg-board p-3 text-lg text-board-ink" : "p-1 text-lg"}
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
                  className="mt-4 min-h-20 w-full rounded-2xl bg-board px-4 text-2xl font-extrabold text-board-ink disabled:opacity-60 aria-pressed:bg-accent aria-pressed:text-accent-ink"
                >
                  {listening ? t.askStop : t.ask}
                </button>
                {listening && (
                  <p className="mt-3 text-xl" aria-hidden="true">
                    {heard || t.listening}
                  </p>
                )}
                {asking && <p className="mt-3 text-lg font-semibold">{t.thinking}</p>}
                {askNote && <p className="mt-3 text-lg font-semibold text-danger">{askNote}</p>}
                <form
                  className="mt-4 flex gap-2"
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
                    className="min-h-14 min-w-0 flex-1 rounded-xl border-2 border-ink bg-surface px-3 text-lg text-ink placeholder:text-muted"
                  />
                  <button type="submit" disabled={asking || !question.trim()} className={btn}>
                    {t.send}
                  </button>
                </form>
              </section>
            </>
          )}
        </article>
      )}

      <button type="button" onClick={() => helpRef.current?.showModal()} className="mt-10 min-h-12 font-semibold underline" aria-keyshortcuts="?">
        {t.shortcuts}
      </button>
      <dialog
        ref={helpRef}
        aria-labelledby="help-h"
        className="m-auto max-w-md rounded-2xl border-2 border-ink bg-surface p-6 text-ink backdrop:bg-black/60"
      >
        <h2 id="help-h" className="text-2xl font-extrabold">
          {t.shortcuts}
        </h2>
        <ul className="mt-3 space-y-1 text-lg">
          {t.shortcutsList.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ul>
        <form method="dialog">
          <button className={`${btn} mt-5 w-full`} autoFocus>
            {t.close}
          </button>
        </form>
      </dialog>

      <PrivacyNote />
    </main>
  );
}
