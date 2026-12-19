"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useApp } from "@/components/AppProvider";
import { LanguagePicker, PrivacyNote, SettingsPanel } from "@/components/Controls";
import { speaker } from "@/lib/speech/tts";

const SEEN = "saathi-welcomed";

export default function Home() {
  const { t, settings } = useApp();
  const [welcome, setWelcome] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read first-visit flag after mount
    setWelcome(localStorage.getItem(SEEN) !== "1");
  }, []);

  const dismiss = (speak: boolean) => {
    localStorage.setItem(SEEN, "1");
    setWelcome(false);
    if (speak) speaker.speak(t.greeting, settings.lang, settings.rate);
  };

  return (
    <main id="main" className="mx-auto max-w-2xl px-5 pt-8 pb-10">
      <header className="mb-8">
        <h1 className="text-6xl leading-none font-extrabold tracking-tight">
          Saathi <span lang="hi" className="font-semibold text-muted">साथी</span>
        </h1>
        <p className="mt-4 max-w-[34ch] text-xl">{t.tagline}</p>
      </header>

      {welcome && (
        <section aria-labelledby="welcome-h" className="mb-8 rounded-2xl border-2 border-ink bg-surface p-5">
          <h2 id="welcome-h" className="text-2xl font-extrabold">
            {t.welcomeTitle}
          </h2>
          <p className="mt-2 text-lg">{t.welcomeBody}</p>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => dismiss(true)}
              className="min-h-16 rounded-xl bg-board text-xl font-extrabold text-board-ink"
            >
              {t.start}
            </button>
            <button
              type="button"
              onClick={() => dismiss(false)}
              className="min-h-16 rounded-xl border-2 border-ink text-xl font-semibold"
            >
              {t.skip}
            </button>
          </div>
        </section>
      )}

      <nav aria-label="Saathi" className="grid gap-4">
        <Link
          href="/explain"
          className="group flex min-h-44 flex-col justify-between rounded-3xl bg-accent p-6 text-accent-ink shadow-[0_6px_0_var(--ink)] active:translate-y-1 active:shadow-[0_2px_0_var(--ink)]"
        >
          <CameraIcon />
          <span>
            <span className="block text-3xl leading-tight font-extrabold">{t.explainTitle}</span>
            <span className="mt-1 block text-lg">{t.explainHint}</span>
          </span>
        </Link>
        <Link
          href="/captions"
          className="board flex min-h-32 flex-col justify-between rounded-3xl bg-board p-6 text-board-ink"
        >
          <CaptionIcon />
          <span>
            <span className="block text-2xl leading-tight font-extrabold">{t.captionsTitle}</span>
            <span className="mt-1 block text-lg">{t.captionsHint}</span>
          </span>
        </Link>
      </nav>

      <div className="mt-8 space-y-6">
        <LanguagePicker />
        <SettingsPanel />
      </div>
      <PrivacyNote />
    </main>
  );
}

function CameraIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 48" className="size-14" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinejoin="round">
      <path d="M6 16h8l4-6h12l4 6h8v24H6z" />
      <circle cx="24" cy="27" r="7" />
    </svg>
  );
}

function CaptionIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 48" className="size-11" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round">
      <rect x="5" y="9" width="38" height="30" rx="5" />
      <path d="M12 22h14M30 22h6M12 30h6M22 30h14" />
    </svg>
  );
}
