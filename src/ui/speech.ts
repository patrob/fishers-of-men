import { warn } from '../game/log';

/** Read a verse aloud with a voice stored on the device, so no text is sent anywhere. */
export function localVoice(): SpeechSynthesisVoice | undefined {
  if (!('speechSynthesis' in window)) return undefined;
  const voices = speechSynthesis.getVoices().filter((v) => v.localService && v.lang.startsWith('en'));
  return voices.find((v) => v.default) ?? voices[0];
}

/** Browsers load their voices late; this tells React when the list changes. */
export function onVoices(listener: () => void): () => void {
  if (!('speechSynthesis' in window)) return () => undefined;
  speechSynthesis.addEventListener('voiceschanged', listener);
  return () => speechSynthesis.removeEventListener('voiceschanged', listener);
}

export function readAloud(text: string): void {
  const voice = localVoice();
  if (!voice) return warn('SPEECH', { code: 'E_NO_LOCAL_VOICE', message: 'this device has no built-in English voice' });
  const say = new SpeechSynthesisUtterance(text);
  say.voice = voice;
  say.rate = 0.88;
  say.onerror = (e) => {
    if (e.error !== 'interrupted' && e.error !== 'canceled') warn('SPEECH', { code: e.error });
  };
  speechSynthesis.cancel();
  speechSynthesis.speak(say);
}

export function hush(): void {
  if ('speechSynthesis' in window) speechSynthesis.cancel();
}
