"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { STRINGS, type Strings } from "@/lib/i18n";
import { LANGS, type Lang } from "@/lib/schema";

export interface Settings {
  lang: Lang;
  scale: 1 | 1.25 | 1.5;
  contrast: "default" | "high";
  rate: number;
  detail: "tutor" | "quick";
}

const DEFAULTS: Settings = { lang: "en", scale: 1, contrast: "default", rate: 1, detail: "tutor" };
const KEY = "saathi-settings";

interface Ctx {
  settings: Settings;
  update: (patch: Partial<Settings>) => void;
  t: Strings;
  announce: (message: string) => void;
}

const AppContext = createContext<Ctx | null>(null);

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp outside AppProvider");
  return ctx;
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<Settings>(DEFAULTS);
  const [message, setMessage] = useState("");
  const clearTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? "null");
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time hydration from localStorage
      if (saved && LANGS.includes(saved.lang)) setSettings({ ...DEFAULTS, ...saved });
      else {
        const guess = navigator.languages.find((l) => /^(hi|mr)\b/i.test(l))?.slice(0, 2) as Lang | undefined;
        if (guess) setSettings({ ...DEFAULTS, lang: guess });
      }
    } catch {
      /* ignore corrupt settings */
    }
  }, []);

  useEffect(() => {
    const html = document.documentElement;
    html.lang = settings.lang;
    html.dataset.contrast = settings.contrast;
    html.style.setProperty("--scale", String(settings.scale));
  }, [settings]);

  const update = useCallback((patch: Partial<Settings>) => {
    setSettings((s) => {
      const next = { ...s, ...patch };
      try {
        localStorage.setItem(KEY, JSON.stringify(next));
      } catch {
        /* private mode */
      }
      return next;
    });
  }, []);

  // The single polite live region: clear first so repeated messages are re-announced.
  const announce = useCallback((m: string) => {
    setMessage("");
    clearTimeout(clearTimer.current);
    clearTimer.current = setTimeout(() => setMessage(m), 50);
  }, []);

  return (
    <AppContext.Provider value={{ settings, update, t: STRINGS[settings.lang], announce }}>
      <a href="#main" className="skip-link">
        {STRINGS[settings.lang].skipLink}
      </a>
      {children}
      <div aria-live="polite" aria-atomic="true" className="sr-only">
        {message}
      </div>
    </AppContext.Provider>
  );
}
