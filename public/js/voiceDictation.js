// made by alienGraphs | Browser SpeechRecognition live voice dictation with interim auto-correction

// ===== LIVE VOICE DICTATION =====
export function isSpeechDictationSupported() {
  if (typeof window === 'undefined') return false;
  return Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
}

export function startVoiceDictation({
  initialText = '',
  lang = 'en-US',
  onUpdate,
  onEnd,
  onError,
} = {}) {
  const SpeechRec =
    typeof window !== 'undefined' &&
    (window.SpeechRecognition || window.webkitSpeechRecognition);

  if (!SpeechRec) {
    onError?.('Live voice dictation is not supported in this browser. Try Chrome, Edge, or Safari.');
    return null;
  }

  const recognition = new SpeechRec();
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.lang = lang;

  const basePrefix = String(initialText || '').trim();
  let finalizedText = '';
  let stopped = false;

  recognition.onresult = (event) => {
    let interim = '';
    for (let i = event.resultIndex; i < event.results.length; i += 1) {
      const result = event.results[i];
      const transcript = result?.[0]?.transcript || '';
      if (result.isFinal) {
        finalizedText = `${finalizedText} ${transcript}`.trim();
      } else {
        interim = `${interim} ${transcript}`.trim();
      }
    }
    const combined = [basePrefix, finalizedText, interim].filter(Boolean).join(' ');
    onUpdate?.(combined);
  };

  recognition.onerror = (event) => {
    if (event.error === 'aborted' || event.error === 'no-speech') return;
    onError?.(`Voice dictation error: ${event.error}`);
  };

  recognition.onend = () => {
    if (!stopped) {
      stopped = true;
      onEnd?.();
    }
  };

  recognition.start();

  return {
    stop: () => {
      if (stopped) return;
      stopped = true;
      try {
        recognition.stop();
      } catch {
        // Ignore stop errors if already ended.
      }
      onEnd?.();
    },
  };
}
