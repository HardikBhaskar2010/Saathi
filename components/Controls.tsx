"use client";

import Link from "next/link";
import { useApp } from "./AppProvider";
import { BackIcon, ChevronIcon, SlidersIcon } from "./Icons";
import { LANGS, type Lang } from "@/lib/schema";
import { STRINGS } from "@/lib/i18n";

const chip =
  "clay-chip flex min-h-14 items-center justify-center px-3 text-center text-lg font-semibold leading-tight";

export function LanguagePicker({ compact = false }: { compact?: boolean }) {
  const { settings, update, t } = useApp();
  return (
    <fieldset>
      <legend className={compact ? "sr-only" : "mb-3 text-lg font-semibold"}>{t.language}</legend>
      <div className="grid grid-cols-3 gap-3">
        {LANGS.map((l: Lang) => (
          <label key={l} lang={l} className={chip}>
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
    <details className="clay group p-2">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 rounded-[var(--radius-sm)] px-3 text-lg font-semibold [&::-webkit-details-marker]:hidden">
        <SlidersIcon className="size-6 shrink-0" />
        <span className="flex-1">{t.settings}</span>
        <ChevronIcon className="size-6 shrink-0 transition-transform duration-200 group-open:rotate-180" />
      </summary>
      <div className="space-y-7 px-3 pt-4 pb-4">
        <fieldset>
          <legend className="mb-3 font-semibold">{t.textSize}</legend>
          <div className="grid grid-cols-3 gap-3">
            {sizes.map((s) => (
              <label key={s.v} className={`${chip} font-extrabold`} style={{ fontSize: `${1 + (s.v - 1) * 1.6}rem` }}>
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

        <label className={`${chip} justify-start gap-3 px-4`}>
          <input
            type="checkbox"
            className="size-7 shrink-0"
            checked={settings.contrast === "high"}
            onChange={(e) => update({ contrast: e.target.checked ? "high" : "default" })}
          />
          {t.highContrast}
        </label>

        <fieldset>
          <legend className="mb-3 font-semibold">{t.detail}</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {(["tutor", "quick"] as const).map((d) => (
              <label key={d} className={chip}>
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
            {t.speechRate}: <span className="tabular-nums">{settings.rate.toFixed(1)}×</span>
          </span>
          <input
            type="range"
            min={0.8}
            max={1.4}
            step={0.1}
            value={settings.rate}
            onChange={(e) => update({ rate: Number(e.target.value) })}
            className="mt-2 h-12 w-full"
          />
        </label>
      </div>
    </details>
  );
}

/** Inner-page header: back button + title, then the language switcher. */
export function PageHeader({ title }: { title: string }) {
  const { t } = useApp();
  return (
    <header className="mb-8 space-y-6">
      <div className="flex items-center gap-4">
        <Link
          href="/"
          aria-label={t.home}
          className="clay-btn flex size-14 shrink-0 items-center justify-center"
        >
          <BackIcon className="size-7" />
        </Link>
        <h1 className="text-[clamp(1.75rem,6vw,2.5rem)] leading-tight font-extrabold">{title}</h1>
      </div>
      <LanguagePicker compact />
    </header>
  );
}

export function PrivacyNote() {
  const { t } = useApp();
  return <p className="mt-14 text-base text-muted">{t.privacy}</p>;
}
