"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useApp } from "@/components/AppProvider";
import { LanguagePicker, PrivacyNote, SettingsPanel } from "@/components/Controls";
import { CameraIcon, CaptionsIcon } from "@/components/Icons";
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
    <main id="main" className="mx-auto w-full max-w-4xl px-5 pt-10 pb-14 sm:px-8 sm:pt-14">
      <header className="mb-10">
        <h1 className="text-[clamp(3rem,13vw,5.5rem)] leading-[0.95] font-extrabold">
          Saathi{" "}
          <span lang="hi" className="font-semibold text-muted">
            साथी
          </span>
        </h1>
        <p className="mt-5 max-w-[30ch] text-xl sm:text-2xl">{t.tagline}</p>
      </header>

      {welcome && (
        <section aria-labelledby="welcome-h" className="clay mb-10 p-6 sm:p-8">
          <h2 id="welcome-h" className="text-2xl font-extrabold">
            {t.welcomeTitle}
          </h2>
          <p className="mt-2 max-w-[55ch] text-lg">{t.welcomeBody}</p>
          <div className="mt-6 grid grid-cols-2 gap-4 sm:max-w-md">
            <button type="button" onClick={() => dismiss(true)} className="clay-btn clay-board min-h-16 text-xl font-extrabold">
              {t.start}
            </button>
            <button type="button" onClick={() => dismiss(false)} className="clay-btn min-h-16 text-xl font-semibold">
              {t.skip}
            </button>
          </div>
        </section>
      )}

      <nav aria-label="Saathi" className="grid gap-6 md:grid-cols-[1.35fr_1fr]">
        <Link
          href="/explain"
          className="clay-btn clay-accent flex min-h-56 flex-col justify-between gap-8 rounded-[2.25rem] p-7 sm:p-8"
        >
          <span className="clay flex size-20 items-center justify-center rounded-[1.5rem] bg-[#f7cf73]">
            <CameraIcon className="size-11" />
          </span>
          <span>
            <span className="block text-[clamp(1.75rem,6vw,2.4rem)] leading-tight font-extrabold">{t.explainTitle}</span>
            <span className="mt-2 block max-w-[32ch] text-lg">{t.explainHint}</span>
          </span>
        </Link>
        <Link
          href="/captions"
          className="clay-btn clay-board flex min-h-44 flex-col justify-between gap-8 rounded-[2.25rem] p-7 sm:p-8"
        >
          <span className="flex size-16 items-center justify-center rounded-[1.25rem] bg-white/12 shadow-[inset_3px_4px_8px_rgb(255_255_255/0.15),inset_-4px_-6px_10px_rgb(0_0_0/0.25)]">
            <CaptionsIcon className="size-9" />
          </span>
          <span>
            <span className="block text-[clamp(1.5rem,5vw,2rem)] leading-tight font-extrabold">{t.captionsTitle}</span>
            <span className="mt-2 block max-w-[28ch] text-lg">{t.captionsHint}</span>
          </span>
        </Link>
      </nav>

      <div className="mt-12 grid items-start gap-8 lg:grid-cols-2">
        <LanguagePicker />
        <SettingsPanel />
      </div>
      <PrivacyNote />
    </main>
  );
}
