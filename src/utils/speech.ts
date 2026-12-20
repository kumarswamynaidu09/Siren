interface Recognition {
  lang: string;
  onresult: (event: { results: { transcript: string }[][] }) => void;
  onend: () => void;
  start: () => void;
}

declare global {
  interface Window {
    SpeechRecognition?: new () => Recognition;
    webkitSpeechRecognition?: new () => Recognition;
  }
}

const SpeechRecognition = window.SpeechRecognition ?? window.webkitSpeechRecognition;

export const canListen = SpeechRecognition !== undefined;

/** Resolves to what was said, or null when nothing was heard. */
export function listen(): Promise<string | null> {
  return new Promise((resolve) => {
    if (!SpeechRecognition) return resolve(null);
    const recognition = new SpeechRecognition();
    recognition.lang = navigator.language;
    recognition.onresult = ({ results }) => resolve(results[0][0].transcript);
    // Also fires after errors and silence; resolving twice is harmless.
    recognition.onend = () => resolve(null);
    recognition.start();
  });
}
