// The spoken voice. It is the one built into the computer or phone (the browser's speechSynthesis).
// Only voices that live on the device itself are used: some browsers also offer voices that send every
// word to a server on the internet, and the words on a lobby screen are nobody else's business.

const synth = typeof window !== 'undefined' ? window.speechSynthesis : undefined;

export const canSpeak = () => Boolean(synth && window.SpeechSynthesisUtterance);

/** The voices on this device: the page's own languages first. */
export function deviceVoices() {
  if (!canSpeak()) return [];
  const mine = (navigator.languages ?? ['en']).map((tag) => tag.slice(0, 2));
  const rank = ({ lang }) => {
    const tag = lang.slice(0, 2);
    if (tag === 'en') return 0; // the lines are in English
    return mine.includes(tag) ? 1 : 2;
  };
  return synth.getVoices().filter((voice) => voice.localService).sort((a, b) => rank(a) - rank(b) || Number(b.default) - Number(a.default));
}

/**
 * @param {(speaking: boolean) => void} onSpeaking so the music can step back meanwhile
 */
export function createSpeaker({ onSpeaking = () => {} } = {}) {
  let current = null;
  let guard = 0;

  function done(utterance) {
    if (utterance !== current) return;
    current = null;
    clearTimeout(guard);
    onSpeaking(false);
  }

  return {
    get speaking() {
      return Boolean(current);
    },

    /** Says it, unless something is still being said. False when this device has no voice of its own. */
    say(text, { voiceName, volume = 1, rate = 0.92, pitch = 1 } = {}) {
      const words = String(text ?? '').trim().slice(0, 400);
      if (!words || current) return false;
      const voices = deviceVoices();
      const voice = voices.find(({ name }) => name === voiceName) ?? voices[0];
      if (!voice) return false;
      const utterance = new SpeechSynthesisUtterance(words);
      Object.assign(utterance, { voice, lang: voice.lang, volume, rate, pitch });
      utterance.onend = () => done(utterance);
      utterance.onerror = () => done(utterance);
      current = utterance;
      onSpeaking(true);
      // Some browsers forget to tell when they are done. Then the music would stay soft forever.
      guard = setTimeout(() => done(utterance), 4000 + words.length * 160);
      synth.speak(utterance);
      return true;
    },

    stop() {
      if (!current) return;
      const utterance = current;
      synth.cancel();
      done(utterance);
    },
  };
}
