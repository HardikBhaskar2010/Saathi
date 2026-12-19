"use client";

import { useEffect, useRef, useState } from "react";
import { useApp } from "@/components/AppProvider";
import { PageHeader, PrivacyNote } from "@/components/Controls";
import { DownloadIcon, EraseIcon, MicIcon, PauseIcon } from "@/components/Icons";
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

  const btn = "clay-btn flex min-h-14 items-center justify-center gap-2 px-4 text-lg font-semibold";

  return (
    <main id="main" className="mx-auto w-full max-w-3xl px-5 pt-8 pb-14 sm:px-8 sm:pt-12">
      <PageHeader title={t.captionsTitle} />

      {!supported ? (
        <p role="alert" className="clay bg-danger-bg p-6 text-xl font-semibold text-danger">
          {t.noStt}
        </p>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-[1.5fr_1fr_1fr]">
            <button
              type="button"
              onClick={
                running
                  ? () => {
                      stop();
                      announce(t.captionsOff);
                    }
                  : start
              }
              aria-pressed={running}
              className={`clay-btn flex min-h-20 items-center justify-center gap-3 px-5 text-2xl font-extrabold max-sm:col-span-full ${running ? "clay-accent listening" : "clay-accent"}`}
            >
              {running ? <PauseIcon className="size-8 shrink-0" /> : <MicIcon className="size-8 shrink-0" />}
              <span>{running ? t.captionsPause : t.captionsStart}</span>
            </button>
            <div className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-2 sm:contents">
              <button
                type="button"
                className={`${btn} sm:min-h-20`}
                onClick={() => {
                  if (lines.length && !window.confirm(t.captionsConfirmClear)) return;
                  setLines([]);
                  setInterim("");
                }}
                disabled={!lines.length && !interim}
              >
                <EraseIcon className="size-6 shrink-0" />
                <span>{t.captionsClear}</span>
              </button>
              <button type="button" className={`${btn} sm:min-h-20`} onClick={save} disabled={!lines.length}>
                <DownloadIcon className="size-6 shrink-0" />
                <span>{t.captionsSave}</span>
              </button>
            </div>
          </div>
          {note && (
            <p role="alert" className="mt-5 text-lg font-semibold text-danger">
              {note}
            </p>
          )}

          {/* The blackboard. Captions are visual; screen-reader users get start/stop announcements, not every word. */}
          <div className="clay clay-board mt-8 p-3 sm:p-4">
            <div
              ref={boxRef}
              lang={settings.lang}
              className="board-scroll h-[58dvh] min-h-72 overflow-y-auto rounded-[1.4rem] p-5 shadow-[inset_6px_8px_16px_rgb(0_0_0/0.3),inset_-4px_-4px_10px_rgb(255_255_255/0.08)] sm:p-7"
              role="log"
              aria-live="off"
              aria-label={t.captionsTitle}
              tabIndex={0}
            >
              {!lines.length && !interim && (
                <p className="flex h-full items-center justify-center text-center text-xl opacity-85">{t.captionsEmpty}</p>
              )}
              <div className="space-y-3 text-[clamp(1.6rem,5.5vw,2.25rem)] leading-snug font-semibold">
                {lines.map((l, i) => (
                  <p key={i}>{l}</p>
                ))}
                {interim && <p className="opacity-70">{interim}</p>}
              </div>
            </div>
          </div>
        </>
      )}
      <PrivacyNote />
    </main>
  );
}
