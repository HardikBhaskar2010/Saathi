// Thin wrapper over the browser SpeechRecognition API (Chrome / Edge / Android Chrome).
import type { Lang } from "../schema";

const BCP47: Record<Lang, string> = { en: "en-IN", hi: "hi-IN", mr: "mr-IN" };

/* eslint-disable @typescript-eslint/no-explicit-any */
type Recognition = any;

function ctor(): (new () => Recognition) | null {
  if (typeof window === "undefined") return null;
  const w = window as any;
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export const sttSupported = () => ctor() !== null;

export type SttError = "not-allowed" | "no-speech" | "network" | "other";

export interface SttOptions {
  lang: Lang;
  continuous: boolean;
  onText: (text: string, isFinal: boolean) => void;
  onError?: (error: SttError) => void;
  onStop?: () => void;
}

/** Starts listening. In continuous mode it auto-restarts when Chrome ends the session. Returns stop(). */
export function listen(opts: SttOptions): () => void {
  const Ctor = ctor();
  if (!Ctor) {
    opts.onError?.("other");
    return () => {};
  }
  let active = true;
  let rec: Recognition;

  const start = () => {
    rec = new Ctor();
    rec.lang = BCP47[opts.lang];
    rec.continuous = opts.continuous;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    rec.onresult = (e: any) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        opts.onText(e.results[i][0].transcript, e.results[i].isFinal);
      }
    };
    rec.onerror = (e: any) => {
      const error: SttError =
        e.error === "not-allowed" || e.error === "service-not-allowed"
          ? "not-allowed"
          : e.error === "no-speech"
            ? "no-speech"
            : e.error === "network"
              ? "network"
              : e.error === "aborted"
                ? "other"
                : "other";
      // only "no-speech" is worth auto-restarting after; anything else (audio-capture, service-not-available…) would loop
      if (e.error !== "no-speech" && e.error !== "aborted") active = false;
      if (e.error !== "aborted" && !(opts.continuous && error === "no-speech")) opts.onError?.(error);
    };
    rec.onend = () => {
      if (active && opts.continuous) {
        try {
          start();
          return;
        } catch {
          /* fall through */
        }
      }
      active = false;
      opts.onStop?.();
    };
    rec.start();
  };

  try {
    start();
  } catch {
    active = false;
    opts.onError?.("other");
    opts.onStop?.();
  }
  return () => {
    active = false;
    try {
      rec?.stop();
    } catch {
      /* already stopped */
    }
  };
}
