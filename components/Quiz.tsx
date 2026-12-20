"use client";

// "Quiz me": 3 spoken questions about the page just explained, answered by voice or typing.
// One call makes the quiz from the explanation text (no image); each answer is matched locally first
// and only sent to the AI when the match is unclear.
import { useEffect, useRef, useState } from "react";
import { useApp } from "@/components/AppProvider";
import { CheckIcon, MicIcon, QuizIcon, SendIcon, StopIcon } from "@/components/Icons";
import type { ExplainResult, Grade, Lang, QuizQuestion } from "@/lib/schema";
import { listen, sttSupported } from "@/lib/speech/stt";
import { speaker } from "@/lib/speech/tts";

type Step = "off" | "making" | "asking" | "grading" | "verdict" | "done";
type Mark = { answer: string; grade: Grade };

async function callQuiz<T>(body: object): Promise<T> {
  let res: Response;
  try {
    res = await fetch("/api/quiz", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(58_000),
    });
  } catch {
    throw new Error("network");
  }
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(["no_key", "no_credit", "busy"].includes(data.error) ? data.error : "provider");
  }
  return res.json();
}

const fill = (s: string, n: number, m: number) => s.replace("{n}", String(n)).replace("{m}", String(m));

// `startSignal` lets the page start the quiz (voice command or shortcut): each new value acts like pressing "Quiz me".
export function Quiz({ result, lang, rate, startSignal = 0 }: { result: ExplainResult; lang: Lang; rate: number; startSignal?: number }) {
  const { t, announce } = useApp();
  const [step, setStep] = useState<Step>("off");
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [index, setIndex] = useState(0);
  const [marks, setMarks] = useState<Mark[]>([]);
  const [answer, setAnswer] = useState("");
  const [note, setNote] = useState("");
  const [listening, setListening] = useState(false);
  const [heard, setHeard] = useState("");

  const headingRef = useRef<HTMLHeadingElement>(null);
  const questionRef = useRef<HTMLHeadingElement>(null);
  const verdictRef = useRef<HTMLParagraphElement>(null);
  const scoreRef = useRef<HTMLHeadingElement>(null);
  const stopListening = useRef<(() => void) | null>(null);
  const live = useRef(0); // bumps on unmount / restart so late replies are dropped

  useEffect(
    () => () => {
      live.current++;
      stopListening.current?.();
    },
    [],
  );

  // Focus follows the quiz after each step has rendered, so it never falls back to <body>:
  // the question heading, then the verdict, then the final score.
  const moveFocus = useRef(false);
  useEffect(() => {
    if (!moveFocus.current) return;
    const el = step === "asking" ? questionRef.current : step === "verdict" ? verdictRef.current : step === "done" ? scoreRef.current : null;
    if (el) {
      el.focus();
      moveFocus.current = false;
    }
  }, [step, index]);

  const say = (text: string) => speaker.speak(text, lang, rate);
  const errorText = (code: string) =>
    code === "network" ? t.errNetwork : code === "no_key" ? t.errNoKey : code === "no_credit" ? t.errNoCredit : code === "busy" ? t.busyLater : t.errProvider;

  const fail = (e: unknown, back: Step) => {
    const msg = errorText(e instanceof Error ? e.message : "");
    setNote(msg);
    setStep(back);
    announce(msg);
    say(msg);
  };

  const ask = (qs: QuizQuestion[], i: number) => {
    setIndex(i);
    setAnswer("");
    setHeard("");
    setNote("");
    setStep("asking");
    moveFocus.current = true;
    say(`${fill(t.quizQuestion, i + 1, qs.length)}. ${qs[i].question}`);
  };

  const start = async () => {
    const id = ++live.current;
    speaker.stop();
    setNote("");
    setMarks([]);
    setStep("making");
    announce(t.quizMaking);
    try {
      const r = await callQuiz<{ questions: QuizQuestion[] }>({
        action: "make",
        lang,
        title: result.title.slice(0, 300),
        summary: result.summary.slice(0, 2000),
        explanation: result.explanation.slice(0, 12000),
        keyTerms: result.keyTerms.slice(0, 12),
      });
      if (id !== live.current) return;
      setQuestions(r.questions);
      ask(r.questions, 0);
    } catch (e) {
      if (id === live.current) fail(e, "off");
    }
  };

  // Started from the page: bring the quiz into view and focus its heading (focus then moves to question 1,
  // as with the button). If a quiz is already running, just take the student back to it.
  const seenSignal = useRef(startSignal);
  useEffect(() => {
    if (startSignal === seenSignal.current) return;
    seenSignal.current = startSignal;
    headingRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
    headingRef.current?.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/set-state-in-effect -- started by the page's voice command or shortcut
    if (step === "off" || step === "done") start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startSignal]);

  const check = async (raw: string) => {
    const text = raw.trim();
    if (!text) return;
    const q = questions[index];
    const id = ++live.current;
    speaker.stop();
    setNote("");
    setStep("grading");
    announce(t.quizChecking);
    try {
      const grade = await callQuiz<Grade>({ action: "grade", lang, question: q.question, keyPoints: q.keyPoints.slice(0, 6), modelAnswer: q.modelAnswer, answer: text });
      if (id !== live.current) return;
      showVerdict({ answer: text, grade });
    } catch (e) {
      if (id === live.current) fail(e, "asking");
    }
  };

  const skip = () => {
    speaker.stop();
    showVerdict({ answer: t.quizSkip, grade: { verdict: "wrong", feedback: questions[index].modelAnswer } });
  };

  const showVerdict = (mark: Mark) => {
    setMarks((m) => [...m, mark]);
    setStep("verdict");
    moveFocus.current = true;
    say(verdictText(mark.grade));
  };

  const verdictText = (g: Grade) =>
    g.verdict === "correct" ? `${t.quizCorrect} ${g.feedback}` : `${g.verdict === "almost" ? t.quizAlmost : t.quizWrong} ${g.feedback}`;

  const next = () => {
    if (index + 1 < questions.length) {
      ask(questions, index + 1);
      return;
    }
    setStep("done");
    moveFocus.current = true;
    const score = marks.filter((m) => m.grade.verdict === "correct").length;
    say(`${fill(t.quizScore, score, questions.length)}. ${t.quizScoreNote}`);
  };

  const toggleListen = () => {
    if (listening) {
      stopListening.current?.();
      return;
    }
    if (!sttSupported()) {
      setNote(t.noStt);
      announce(t.noStt);
      return;
    }
    speaker.stop(); // don't transcribe ourselves
    setHeard("");
    setNote("");
    setListening(true);
    announce(t.listening);
    let finalText = "";
    stopListening.current = listen({
      lang,
      continuous: false,
      onText: (text, isFinal) => {
        setHeard(text);
        setAnswer(text);
        if (isFinal) finalText = text;
      },
      onError: (err) => {
        const msg = err === "not-allowed" ? t.noMic : err === "no-speech" ? t.noSpeech : t.noStt;
        setNote(msg);
        announce(msg);
      },
      onStop: () => {
        setListening(false);
        stopListening.current = null;
        if (finalText) check(finalText);
      },
    });
  };

  const btn = "clay-btn min-h-14 px-4 text-lg leading-tight font-semibold break-words";
  const q = questions[index];
  const mark = marks[index];
  const score = marks.filter((m) => m.grade.verdict === "correct").length;
  const tone = (v: Grade["verdict"]) => (v === "correct" ? "clay-board" : v === "almost" ? "clay-accent" : "bg-danger-bg text-danger");

  return (
    <section className="clay mt-8 p-5 sm:p-7" aria-labelledby="quiz-h">
      <h3 id="quiz-h" ref={headingRef} tabIndex={-1} className="flex scroll-mt-6 items-center gap-3 text-2xl font-extrabold">
        <QuizIcon className="size-8 shrink-0" />
        {t.quizMe}
      </h3>

      {step === "off" && (
        <>
          <p className="mt-3 max-w-[48ch] text-lg">{t.quizIntro}</p>
          <button type="button" onClick={start} aria-keyshortcuts="Z" className="clay-btn clay-accent mt-5 flex min-h-20 w-full items-center justify-center gap-3 px-5 text-2xl font-extrabold">
            <QuizIcon className="size-8 shrink-0" />
            <span>{t.quizMe}</span>
          </button>
        </>
      )}

      {(step === "making" || step === "grading") && (
        <p className="mt-5 flex items-center gap-3 text-xl font-semibold">
          <span className="dots flex gap-1.5 text-board" aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
          {step === "making" ? t.quizMaking : t.quizChecking}
        </p>
      )}

      {q && (step === "asking" || step === "grading" || step === "verdict") && (
        <div className="mt-5">
          <h4 ref={questionRef} tabIndex={-1} className="text-lg font-extrabold text-muted">
            {fill(t.quizQuestion, index + 1, questions.length)}
          </h4>
          <p className="mt-1 text-2xl leading-snug font-semibold">{q.question}</p>
        </div>
      )}

      {q && step === "asking" && (
        <>
          <button
            type="button"
            onClick={toggleListen}
            aria-pressed={listening}
            className={`clay-btn mt-6 flex min-h-20 w-full items-center justify-center gap-3 px-5 text-2xl font-extrabold ${listening ? "clay-accent listening" : "clay-board"}`}
          >
            {listening ? <StopIcon className="size-8 shrink-0" /> : <MicIcon className="size-8 shrink-0" />}
            <span>{listening ? t.quizAnswerStop : t.quizAnswerVoice}</span>
          </button>
          {listening && (
            <p className="mt-4 text-xl" aria-hidden="true">
              {heard || t.listening}
            </p>
          )}
          <form
            className="mt-5 flex gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              check(answer);
            }}
          >
            <label className="sr-only" htmlFor="quiz-answer">
              {t.quizType}
            </label>
            <input
              id="quiz-answer"
              name="quiz-answer"
              autoComplete="off"
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              maxLength={500}
              placeholder={t.quizType}
              className="clay-well min-h-14 min-w-0 flex-1 px-4 text-lg text-ink placeholder:text-muted"
            />
            <button type="submit" disabled={!answer.trim() || listening} className={`${btn} flex items-center gap-2`}>
              <SendIcon className="size-6 shrink-0" />
              <span className="max-sm:sr-only">{t.quizCheck}</span>
            </button>
          </form>
          <button type="button" onClick={skip} className="mt-4 min-h-12 text-lg font-semibold underline underline-offset-4">
            {t.quizSkip}
          </button>
        </>
      )}

      {note && <p className="mt-4 text-lg font-semibold text-danger">{note}</p>}

      {q && mark && step === "verdict" && (
        <div className="mt-6">
          <p className="text-base text-muted">
            {t.quizYourAnswer}: <span className="text-ink">{mark.answer}</span>
          </p>
          <p ref={verdictRef} tabIndex={-1} className={`clay mt-3 p-5 text-xl leading-snug ${tone(mark.grade.verdict)}`}>
            <span className="font-extrabold">
              {mark.grade.verdict === "correct" ? t.quizCorrect : mark.grade.verdict === "almost" ? t.quizAlmost : t.quizWrong}
            </span>{" "}
            {mark.grade.feedback}
          </p>
          <button type="button" onClick={next} className={`${btn} clay-accent mt-5 w-full text-xl font-extrabold`}>
            {index + 1 < questions.length ? t.quizNext : t.quizFinish}
          </button>
        </div>
      )}

      {step === "done" && (
        <div className="mt-5">
          <h4 ref={scoreRef} tabIndex={-1} className="text-3xl font-extrabold">
            {fill(t.quizScore, score, questions.length)}
          </h4>
          <p className="mt-2 text-lg text-muted">{t.quizScoreNote}</p>
          <ol className="mt-5 space-y-3">
            {questions.map((qq, i) => (
              <li key={i} className="clay-well flex items-start gap-3 p-4 text-lg">
                <span className={`grid size-8 shrink-0 place-items-center rounded-full ${marks[i]?.grade.verdict === "correct" ? "bg-board text-white" : "bg-surface"}`} aria-hidden="true">
                  {marks[i]?.grade.verdict === "correct" ? <CheckIcon className="size-5" /> : i + 1}
                </span>
                <span>
                  {qq.question}{" "}
                  <span className="font-extrabold">
                    {marks[i]?.grade.verdict === "correct" ? t.quizCorrect : marks[i]?.grade.verdict === "almost" ? t.quizAlmost.replace(/:$/, "") : t.quizWrong.replace(/:$/, "")}
                  </span>
                </span>
              </li>
            ))}
          </ol>
          <button type="button" onClick={start} className={`${btn} mt-5 flex w-full items-center justify-center gap-2`}>
            <QuizIcon className="size-6 shrink-0" />
            <span>{t.quizAgain}</span>
          </button>
        </div>
      )}
    </section>
  );
}
