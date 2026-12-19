"use client";

import { useEffect, useRef, useState } from "react";
import { useApp } from "@/components/AppProvider";
import { PageHeader, PrivacyNote } from "@/components/Controls";
import { listen, sttSupported } from "@/lib/speech/stt";
import { speaker } from "@/lib/speech/tts";

export default function CaptionsPage() {
  const { t, settings, announce } = useApp();
  const [lines, setLines] = useState<string[]>([]);
  const [interim, setInterim] = useState("");
  const [running, setRunning] = useState(false);
  const [note, setNote] = useState("");
  const [supported, setSupported] = useState(true);
  const stopRef = useRef<(() => void) | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- feature detection needs window
  useEffect(() => setSupported(sttSupported()), []);
  useEffect(() => () => stopRef.current?.(), []);
  // keep the newest caption in view without scrolling the whole page
  useEffect(() => {
    const box = boxRef.current;
    if (box) box.scrollTop = box.scrollHeight;
  }, [lines, interim]);

  const stop = () => {
    stopRef.current?.();
    stopRef.current = null;
    setRunning(false);
    setInterim("");
  };

  const start = () => {
    speaker.stop();
    setNote("");
    setRunning(true);
    announce(t.captionsOn);
    const session = listen({
      lang: settings.lang,
      continuous: true,
      onText: (text, isFinal) => {
        if (isFinal) {
          setInterim("");
          if (text.trim()) setLines((l) => [...l, text.trim()]);
        } else setInterim(text);
      },
      onError: (err) => {
        const msg = err === "not-allowed" ? t.noMic : err === "network" ? t.errNetwork : "";
        if (msg) {
          setNote(msg);
          announce(msg);
        }
      },
      onStop: () => {
        // an older session ending after a language switch must not clobber the new one
        if (stopRef.current !== session) return;
        stopRef.current = null;
        setRunning(false);
        setInterim("");
      },
    });
    stopRef.current = session;
  };

  // Restart in the new language if it changes while captions are running.
  useEffect(() => {
    if (!stopRef.current) return;
    stopRef.current();
    start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.lang]);

  const save = () => {
    const stamp = new Date().toLocaleString();
    const blob = new Blob([`Saathi captions, ${stamp}\n\n${lines.join("\n")}\n`], { type: "text/plain;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `saathi-notes-${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(a.href);
    announce(t.captionsSaved);
  };

  const btn = "min-h-14 rounded-xl border-2 border-ink bg-surface px-4 text-lg font-semibold disabled:opacity-50";

  return (
    <main id="main" className="mx-auto max-w-3xl px-5 pt-6 pb-10">
      <PageHeader title={t.captionsTitle} />

      {!supported ? (
        <p role="alert" className="rounded-2xl border-2 border-danger bg-surface p-5 text-xl font-semibold text-danger">
          {t.noStt}
        </p>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <button
              type="button"
              onClick={running ? () => { stop(); announce(t.captionsOff); } : start}
              aria-pressed={running}
              className="min-h-20 rounded-2xl bg-accent px-4 text-2xl font-extrabold text-accent-ink shadow-[0_5px_0_var(--ink)] active:translate-y-1 active:shadow-none sm:col-span-3"
            >
              {running ? t.captionsPause : t.captionsStart}
            </button>
            <button type="button" className={btn} onClick={() => {
                if (lines.length && !window.confirm(t.captionsConfirmClear)) return;
                setLines([]);
                setInterim("");
              }} disabled={!lines.length && !interim}>
              {t.captionsClear}
            </button>
            <button type="button" className={`${btn} sm:col-span-2`} onClick={save} disabled={!lines.length}>
              {t.captionsSave}
            </button>
          </div>
          {note && <p role="alert" className="mt-4 text-lg font-semibold text-danger">{note}</p>}

          {/* Captions are visual; screen-reader users get the start/stop announcements, not every word. */}
          <div
            ref={boxRef}
            lang={settings.lang}
            className="board mt-6 h-[60dvh] overflow-y-auto rounded-3xl bg-board p-6 text-board-ink"
            role="log"
            aria-live="off"
            aria-label={t.captionsTitle}
            tabIndex={0}
          >
            {!lines.length && !interim && <p className="text-xl opacity-80">{t.captionsEmpty}</p>}
            <div className="space-y-3 text-[2rem] leading-snug font-semibold">
              {lines.map((l, i) => (
                <p key={i}>{l}</p>
              ))}
              {interim && <p className="opacity-70">{interim}</p>}
            </div>
          </div>
        </>
      )}
      <PrivacyNote />
    </main>
  );
}
