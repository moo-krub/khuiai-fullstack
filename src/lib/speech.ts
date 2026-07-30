/**
 * Reading a reply aloud, using the browser's own speech synthesis.
 *
 * No backend and no provider quota: the voices ship with the operating system. That also
 * means Thai voice availability varies by machine, so this degrades to "no sound" rather
 * than reading Thai text with an English voice, which is unintelligible.
 */

export function speechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

function pickThaiVoice(): SpeechSynthesisVoice | null {
  const voices = window.speechSynthesis.getVoices();
  return voices.find((v) => v.lang === 'th-TH') ?? voices.find((v) => v.lang.startsWith('th')) ?? null;
}

/**
 * Speaks `text`, returning whether it started. `onEnd` fires when it finishes or is
 * cancelled, so the caller can clear its "now speaking" state either way.
 */
export function speak(text: string, onEnd?: () => void): boolean {
  if (!speechSupported() || !text.trim()) return false;

  // Anything already queued is a previous message; keep only one voice at a time.
  window.speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'th-TH';
  const voice = pickThaiVoice();
  if (voice) utterance.voice = voice;
  utterance.rate = 1;
  utterance.onend = () => onEnd?.();
  utterance.onerror = () => onEnd?.();

  window.speechSynthesis.speak(utterance);
  return true;
}

export function stopSpeaking(): void {
  if (speechSupported()) window.speechSynthesis.cancel();
}
