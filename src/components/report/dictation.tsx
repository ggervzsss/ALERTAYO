"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Mic, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Voice typing for a text field, using the browser's speech recognition
 * (Chrome, Edge, Safari and Android browsers). In Chrome the audio is sent to
 * the browser's speech service to be transcribed, so it needs a connection.
 */

interface RecognitionResult {
  isFinal: boolean;
  0: { transcript: string };
}
interface RecognitionEvent {
  resultIndex: number;
  results: ArrayLike<RecognitionResult>;
}
interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: RecognitionEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type RecognitionCtor = new () => Recognition;

function recognitionCtor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const LANGS = [
  { code: "en-PH", label: "English" },
  { code: "fil-PH", label: "Filipino" },
] as const;

const noop = () => () => {};

export function DictationButton({
  onText,
  describedBy,
}: {
  /** Called with each finished phrase. */
  onText: (text: string) => void;
  describedBy?: string;
}) {
  const supported = useSyncExternalStore(noop, () => recognitionCtor() !== null, () => false);
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [lang, setLang] = useState<(typeof LANGS)[number]["code"]>("en-PH");
  const rec = useRef<Recognition | null>(null);
  const onTextRef = useRef(onText);
  useEffect(() => {
    onTextRef.current = onText;
  }, [onText]);

  useEffect(() => () => rec.current?.abort(), []);

  if (!supported) {
    return (
      <p className="text-xs text-muted-foreground">
        Tip: to speak instead of type, tap the microphone on your phone&apos;s keyboard.
      </p>
    );
  }

  function start() {
    const Ctor = recognitionCtor();
    if (!Ctor) return;
    if (!window.isSecureContext) {
      setError("Voice typing needs a secure (https) connection. Use the microphone on your keyboard instead.");
      return;
    }
    setError(null);
    const r = new Ctor();
    r.lang = lang;
    r.continuous = true;
    r.interimResults = true;
    r.onresult = (e) => {
      let pending = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        const text = res[0].transcript.trim();
        if (!text) continue;
        if (res.isFinal) onTextRef.current(text);
        else pending += `${text} `;
      }
      setInterim(pending.trim());
    };
    r.onerror = (e) => {
      if (e.error === "aborted") return;
      setError(
        e.error === "not-allowed" || e.error === "service-not-allowed"
          ? "Microphone permission is turned off for this site. Allow the microphone in your browser's site settings and try again."
          : e.error === "no-speech"
            ? "We didn't hear anything. Tap Speak and try again."
            : e.error === "network"
              ? "Voice typing needs an internet connection. Type your description instead."
              : e.error === "audio-capture"
                ? "No microphone was found."
                : "Voice typing stopped. Tap Speak to try again.",
      );
    };
    r.onend = () => {
      setListening(false);
      setInterim("");
      rec.current = null;
    };
    rec.current = r;
    try {
      r.start();
      setListening(true);
    } catch {
      setError("Voice typing could not start. Try again.");
    }
  }

  function stop() {
    rec.current?.stop();
  }

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant={listening ? "default" : "outline"}
          size="sm"
          onClick={listening ? stop : start}
          aria-pressed={listening}
          aria-describedby={describedBy}
          className={cn(listening && "bg-red-700 hover:bg-red-800")}
        >
          {listening ? <Square aria-hidden /> : <Mic aria-hidden />}
          {listening ? "Stop" : "Speak"}
        </Button>
        <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
          Language
          <select
            value={lang}
            disabled={listening}
            onChange={(e) => setLang(e.target.value as typeof lang)}
            className="h-8 rounded-md border bg-background px-1.5 text-xs text-foreground"
          >
            {LANGS.map((l) => (
              <option key={l.code} value={l.code}>
                {l.label}
              </option>
            ))}
          </select>
        </label>
        {listening ? (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-800" aria-live="polite">
            <span className="size-2 animate-pulse rounded-full bg-red-600" aria-hidden /> Listening…
          </span>
        ) : null}
      </div>
      {interim ? <p className="text-sm text-muted-foreground italic">{interim}</p> : null}
      {error ? (
        <p role="alert" className="text-sm font-medium text-orange-900">
          {error}
        </p>
      ) : null}
    </div>
  );
}
