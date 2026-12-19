// Browser text-to-speech with sentence chunking, voice fallback and
// Android-safe pause (cancel + remember the chunk, then resume from it).
import type { Lang } from "../schema";

const BCP47: Record<Lang, string> = { en: "en-IN", hi: "hi-IN", mr: "mr-IN" };

export type VoiceMatch = "exact" | "hindi" | "none";
export type SpeakState = "idle" | "speaking" | "paused";

const supported = () => typeof window !== "undefined" && "speechSynthesis" in window;

let voices: SpeechSynthesisVoice[] = [];
function loadVoices() {
  if (!supported()) return;
  voices = speechSynthesis.getVoices();
}
if (supported()) {
  loadVoices();
  speechSynthesis.addEventListener?.("voiceschanged", loadVoices);
}

const byPrefix = (prefix: string) =>
  voices.filter((v) => v.lang.replace("_", "-").toLowerCase().startsWith(prefix));

export function pickVoice(lang: Lang): { voice: SpeechSynthesisVoice | null; match: VoiceMatch } {
  loadVoices();
  if (lang === "en") {
    const v = byPrefix("en-in")[0] ?? byPrefix("en")[0] ?? null;
    return { voice: v, match: v ? "exact" : "none" };
  }
  const exact = byPrefix(lang)[0];
  if (exact) return { voice: exact, match: "exact" };
  // Hindi voices read Devanagari Marathi reasonably well.
  const hindi = lang === "mr" ? byPrefix("hi")[0] : undefined;
  if (hindi) return { voice: hindi, match: "hindi" };
  return { voice: null, match: "none" };
}

/** Split on sentence ends (. ? ! ।) into chunks under ~200 chars; Chrome cuts long utterances. */
export function chunkText(text: string, max = 200): string[] {
  const sentences = text.replace(/\s+/g, " ").match(/[^.?!।]+[.?!।]*\s*/g) ?? [];
  const chunks: string[] = [];
  let current = "";
  for (const raw of sentences) {
    const s = raw.trim();
    if (!s) continue;
    if (s.length > max) {
      if (current) {
        chunks.push(current);
        current = "";
      }
      // break overly long sentences at commas / spaces
      let rest = s;
      while (rest.length > max) {
        let cut = rest.lastIndexOf(",", max);
        if (cut < max / 2) cut = rest.lastIndexOf(" ", max);
        if (cut <= 0) cut = max;
        chunks.push(rest.slice(0, cut + 1).trim());
        rest = rest.slice(cut + 1).trim();
      }
      current = rest;
    } else if ((current + " " + s).trim().length > max) {
      chunks.push(current);
      current = s;
    } else {
      current = (current + " " + s).trim();
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

type Listener = (state: SpeakState) => void;

class Speaker {
  private chunks: string[] = [];
  private index = 0;
  private lang: Lang = "en";
  private rate = 1;
  private run = 0; // bumps on every start/stop so stale onend callbacks are ignored
  private keep: SpeechSynthesisUtterance[] = []; // avoid GC cutting speech off in Chrome
  state: SpeakState = "idle";
  private listeners = new Set<Listener>();

  get available() {
    return supported();
  }

  subscribe(fn: Listener) {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  }

  private set(state: SpeakState) {
    this.state = state;
    this.listeners.forEach((fn) => fn(state));
  }

  speak(text: string, lang: Lang, rate = this.rate) {
    this.chunks = chunkText(text);
    this.index = 0;
    this.lang = lang;
    this.rate = rate;
    this.play();
  }

  setRate(rate: number) {
    this.rate = rate;
    if (this.state === "speaking") this.play(); // restart current chunk at the new rate
  }

  private play() {
    if (!supported()) return;
    const run = ++this.run;
    speechSynthesis.cancel();
    if (this.index >= this.chunks.length) return this.set("idle");
    const { voice, match } = pickVoice(this.lang);
    // Voices are loaded and none fits: don't read Devanagari with an English voice; the UI shows text instead.
    // (An empty list can just mean voices haven't loaded yet, so we still try then.)
    if (match === "none" && this.lang !== "en" && voices.length > 0) return this.set("idle");
    this.set("speaking");
    const next = () => {
      if (run !== this.run) return;
      if (this.index >= this.chunks.length) {
        this.keep = [];
        return this.set("idle");
      }
      const u = new SpeechSynthesisUtterance(this.chunks[this.index]);
      u.lang = voice?.lang ?? BCP47[this.lang];
      if (voice) u.voice = voice;
      u.rate = this.rate;
      u.onend = () => {
        if (run !== this.run) return;
        this.index++;
        next();
      };
      u.onerror = (e) => {
        if (run !== this.run || e.error === "interrupted" || e.error === "canceled") return;
        this.index++;
        next();
      };
      this.keep = [u];
      speechSynthesis.speak(u);
    };
    // Android Chrome can drop an utterance queued right after cancel(); give it a beat.
    setTimeout(() => {
      if (run === this.run) next();
    }, 60);
  }

  pause() {
    if (this.state !== "speaking") return;
    this.run++;
    speechSynthesis.cancel();
    this.set("paused");
  }

  resume() {
    if (this.state === "paused") this.play();
  }

  toggle() {
    if (this.state === "speaking") this.pause();
    else if (this.state === "paused") this.resume();
    else this.repeat();
  }

  repeat() {
    if (!this.chunks.length) return;
    this.index = 0;
    this.play();
  }

  stop() {
    this.run++;
    if (supported()) speechSynthesis.cancel();
    this.set("idle");
  }
}

export const speaker = new Speaker();
