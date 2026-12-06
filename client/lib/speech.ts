const DEFAULT_BCP47: Record<string, string> = {
  en: "en-US",
  fr: "fr-FR",
  de: "de-DE",
  ja: "ja-JP",
};

export interface SpeechCallbacks {
  onStart?: () => void;
  onEnd?: () => void;
  onError?: () => void;
}

/**
 * Return whether the current browser environment supports the Web Speech API.
 */
export function isSpeechSynthesisSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof SpeechSynthesisUtterance !== "undefined"
  );
}

// Some browsers (e.g. Chrome) load voices asynchronously; requesting them early warms the list.
if (isSpeechSynthesisSupported()) {
  window.speechSynthesis.getVoices();
}

const normalizeVoiceLang = (lang: string) => lang.replace(/_/g, "-").toLowerCase();

/**
 * Normalize a short or regional language code into a BCP-47 tag suitable for speech synthesis.
 */
export function resolveLangTag(languageCode?: string): string | undefined {
  if (!languageCode) return undefined;
  const normalized = languageCode.trim().replace(/_/g, "-");
  if (!normalized) return undefined;
  if (normalized.includes("-")) return normalized;
  return DEFAULT_BCP47[normalized.toLowerCase()] ?? normalized;
}

/**
 * Return all available voices whose language matches the primary subtag of the given code.
 */
function getMatchingVoices(voices: SpeechSynthesisVoice[], languageCode?: string): SpeechSynthesisVoice[] {
  if (!languageCode) return [];
  const prefix = languageCode.trim().toLowerCase().split(/[-_]/)[0];
  if (!prefix) return [];
  return voices.filter((v) => {
    const lang = normalizeVoiceLang(v.lang);
    return lang === prefix || lang.startsWith(`${prefix}-`);
  });
}

/**
 * Pick the best available SpeechSynthesisVoice for a language code, preferring default and exact region matches.
 */
export function findBestVoice(languageCode?: string): SpeechSynthesisVoice | null {
  if (!languageCode || !isSpeechSynthesisSupported()) return null;

  const matching = getMatchingVoices(window.speechSynthesis.getVoices(), languageCode);
  if (!matching.length) return null;

  const target = resolveLangTag(languageCode)?.toLowerCase();

  // Prefer Chrome's "Google …" voices (e.g. "Google Deutsch"), which sound much more natural
  // than most OS-provided voices.
  const googleVoices = matching.filter((v) => /^google\b/i.test(v.name));
  if (googleVoices.length) {
    return (target && googleVoices.find((v) => normalizeVoiceLang(v.lang) === target)) || googleVoices[0];
  }

  if (target) {
    const exactDefault = matching.find((v) => normalizeVoiceLang(v.lang) === target && v.default);
    if (exactDefault) return exactDefault;

    const exact = matching.find((v) => normalizeVoiceLang(v.lang) === target);
    if (exact) return exact;
  }

  return matching.find((v) => v.default) ?? matching[0];
}

/**
 * Speak text using the browser Web Speech API, cancelling any queued speech first.
 */
export function speakText(
  text: string,
  languageCode?: string,
  callbacks?: SpeechCallbacks
): boolean {
  const trimmed = text.trim();
  if (!isSpeechSynthesisSupported() || !trimmed) return false;

  window.speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(trimmed);
  const langTag = resolveLangTag(languageCode);
  if (langTag) {
    utterance.lang = langTag;
  }

  const voices = window.speechSynthesis.getVoices();
  const matchingVoices = getMatchingVoices(voices, languageCode);
  const voice = findBestVoice(languageCode);
  if (voice) {
    utterance.voice = voice;
  }

  console.log("[TTS] speakText", {
    text: trimmed,
    inputLanguageCode: languageCode,
    resolvedLangTag: langTag,
    utteranceLang: utterance.lang,
    selectedVoice: voice
      ? { name: voice.name, lang: voice.lang, default: voice.default, localService: voice.localService }
      : null,
    totalVoices: voices.length,
    matchingVoices: matchingVoices.map((v) => `${v.name} (${v.lang})`),
  });

  if (callbacks?.onStart) {
    utterance.onstart = () => callbacks.onStart?.();
  }
  if (callbacks?.onEnd) {
    utterance.onend = () => callbacks.onEnd?.();
  }
  utterance.onerror = (event) => {
    console.warn("[TTS] speech error", event.error, event);
    callbacks?.onError?.();
  };

  window.speechSynthesis.speak(utterance);
  return true;
}

/**
 * Stop any currently active or queued speech synthesis.
 */
export function stopSpeaking(): void {
  if (!isSpeechSynthesisSupported()) return;
  window.speechSynthesis.cancel();
}
