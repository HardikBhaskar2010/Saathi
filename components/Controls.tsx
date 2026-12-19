"use client";

import Link from "next/link";
import { useApp } from "./AppProvider";
import { LANGS, type Lang } from "@/lib/schema";
import { STRINGS } from "@/lib/i18n";

export function LanguagePicker() {
  const { settings, update, t } = useApp();
  return (
    <fieldset>
      <legend className="mb-2 font-semibold">{t.language}</legend>
      <div className="grid grid-cols-3 gap-2">
        {LANGS.map((l: Lang) => (
          <label
            key={l}
            lang={l}
            className="flex min-h-14 cursor-pointer items-center justify-center rounded-xl border-2 border-line bg-surface px-2 text-lg font-semibold has-[:checked]:border-ink has-[:checked]:bg-board has-[:checked]:text-board-ink has-[:focus-visible]:outline-4 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--focus)]"
          >
            <input
              type="radio"
              name="lang"
              value={l}
              checked={settings.lang === l}
              onChange={() => update({ lang: l })}
              className="sr-only"
            />
            {STRINGS[l].langName}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function SettingsPanel() {
  const { settings, update, t } = useApp();
  const sizes = [
    { v: 1, label: "A" },
    { v: 1.25, label: "A+" },
    { v: 1.5, label: "A++" },
  ] as const;
  return (
    <details className="rounded-2xl border-2 border-line bg-surface p-4">
      <summary className="min-h-12 cursor-pointer py-2 text-lg font-semibold">{t.settings}</summary>
      <div className="mt-4 space-y-6">
        <fieldset>
          <legend className="mb-2 font-semibold">{t.textSize}</legend>
          <div className="grid grid-cols-3 gap-2">
            {sizes.map((s) => (
              <label
                key={s.v}
                className="flex min-h-14 cursor-pointer items-center justify-center rounded-xl border-2 border-line font-extrabold has-[:checked]:border-ink has-[:checked]:bg-board has-[:checked]:text-board-ink has-[:focus-visible]:outline-4 has-[:focus-visible]:outline-[var(--focus)]"
                style={{ fontSize: `${1 + (s.v - 1) * 1.6}rem` }}
              >
                <input
                  type="radio"
                  name="scale"
                  className="sr-only"
                  checked={settings.scale === s.v}
                  onChange={() => update({ scale: s.v })}
                  aria-label={`${t.textSize} ${s.label}`}
                />
                {s.label}
              </label>
            ))}
          </div>
        </fieldset>

        <label className="flex min-h-12 cursor-pointer items-center gap-3 text-lg">
          <input
            type="checkbox"
            className="size-7 accent-[var(--board)]"
            checked={settings.contrast === "high"}
            onChange={(e) => update({ contrast: e.target.checked ? "high" : "default" })}
          />
          {t.highContrast}
        </label>

        <fieldset>
          <legend className="mb-2 font-semibold">{t.detail}</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {(["tutor", "quick"] as const).map((d) => (
              <label
                key={d}
                className="flex min-h-14 cursor-pointer items-center justify-center rounded-xl border-2 border-line px-3 text-center font-semibold has-[:checked]:border-ink has-[:checked]:bg-board has-[:checked]:text-board-ink has-[:focus-visible]:outline-4 has-[:focus-visible]:outline-[var(--focus)]"
              >
                <input
                  type="radio"
                  name="detail"
                  className="sr-only"
                  checked={settings.detail === d}
                  onChange={() => update({ detail: d })}
                />
                {d === "tutor" ? t.detailTutor : t.detailQuick}
              </label>
            ))}
          </div>
        </fieldset>

        <label className="block text-lg">
          <span className="font-semibold">
            {t.speechRate}: {settings.rate.toFixed(1)}×
          </span>
          <input
            type="range"
            min={0.8}
            max={1.4}
            step={0.1}
            value={settings.rate}
            onChange={(e) => update({ rate: Number(e.target.value) })}
            className="mt-2 h-12 w-full accent-[var(--board)]"
          />
        </label>
      </div>
    </details>
  );
}

/** Compact header for inner pages: home link + language switcher. */
export function PageHeader({ title }: { title: string }) {
  const { t } = useApp();
  return (
    <header className="mb-6 space-y-4">
      <nav>
        <Link
          href="/"
          className="inline-flex min-h-12 items-center rounded-xl border-2 border-line bg-surface px-4 font-semibold"
        >
          <span aria-hidden="true" className="mr-2">
            ‹
          </span>
          {t.home}
        </Link>
      </nav>
      <h1 className="text-4xl leading-tight font-extrabold">{title}</h1>
      <LanguagePicker />
    </header>
  );
}

export function PrivacyNote() {
  const { t } = useApp();
  return <p className="mt-12 border-t-2 border-line pt-4 text-base text-muted">{t.privacy}</p>;
}
