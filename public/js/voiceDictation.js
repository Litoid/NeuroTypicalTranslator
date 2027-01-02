// made by alienGraphs | Browser SpeechRecognition live voice dictation with EN/ES default & auto-swap

const LANG_STORAGE_KEY = 'nt_translator_lang';
const SPANISH_HINT_RE =
  /[¿¡ñáéíóúü]|\b(hola|que|qué|pero|porque|estoy|estaba|dijo|ayer|hoy|quiero|necesito|siento|puede|puedo|gracias|bueno|malo|trabajo|pareja|familia)\b/i;
const ENGLISH_HINT_RE =
  /\b(the|and|that|with|said|today|yesterday|want|need|feel|meeting|manager|partner|please|because|about|would|could)\b/i;

// ===== LANGUAGE PREFERENCE =====
export function getDefaultLanguage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
      if (saved === 'es-ES' || saved === 'en-US') return saved;
    }
  } catch {
    // Ignore storage access errors.
  }
  if (typeof navigator !== 'undefined' && String(navigator.language || '').toLowerCase().startsWith('es')) {
    return 'es-ES';
  }
  return 'en-US';
}

export function setDefaultLanguage(lang) {
  const safe = lang === 'es-ES' ? 'es-ES' : 'en-US';
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(LANG_STORAGE_KEY, safe);
    }
  } catch {
    // Ignore storage access errors.
  }
  return safe;
}

export function detectDictationLanguage(text, fallbackLang = getDefaultLanguage()) {
  const sample = String(text || '').trim();
  if (!sample) return fallbackLang;
  const esHits = (sample.match(new RegExp(SPANISH_HINT_RE.source, 'gi')) || []).length;
  const enHits = (sample.match(new RegExp(ENGLISH_HINT_RE.source, 'gi')) || []).length;
  if (esHits > enHits && esHits >= 1) return 'es-ES';
  if (enHits > esHits && enHits >= 1) return 'en-US';
  return fallbackLang;
}

// ===== LIVE VOICE DICTATION =====
export function startVoiceDictation({
  initialText = '',
  lang = '',
  onUpdate,
  onLangDetected,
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

  let activeLang = detectDictationLanguage(initialText, lang || getDefaultLanguage());
  const basePrefix = String(initialText || '').trim();
  let finalizedText = '';
  let stopped = false;
  let swapping = false;
  let recognition = null;

  function launchRecognition() {
    recognition = new SpeechRec();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = activeLang;

    recognition.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        const transcript = result?.[0]?.transcript || '';
        if (result.isFinal) {
          finalizedText = `${finalizedText} ${transcript}`.trim();
          const detected = detectDictationLanguage(transcript, activeLang);
          if (detected !== activeLang) {
            activeLang = detected;
            onLangDetected?.(activeLang);
            swapping = true;
            try {
              recognition.stop();
            } catch {
              swapping = false;
            }
          }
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
      if (swapping && !stopped) {
        swapping = false;
        launchRecognition();
        return;
      }
      if (!stopped) {
        stopped = true;
        onEnd?.();
      }
    };

    recognition.start();
  }

  launchRecognition();

  return {
    stop: () => {
      if (stopped) return;
      stopped = true;
      swapping = false;
      try {
        recognition?.stop();
      } catch {
        // Ignore stop errors if already ended.
      }
      onEnd?.();
    },
  };
}
