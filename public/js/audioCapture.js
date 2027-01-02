// made by alienGraphs | Browser voice-note recorder and spoken demo clip preview player

// ===== VOICE NOTE RECORDER =====
function pickSupportedAudioMime() {
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  for (const mime of candidates) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return '';
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      const idx = dataUrl.indexOf(',');
      resolve(idx >= 0 ? dataUrl.slice(idx + 1) : '');
    };
    reader.onerror = () => reject(new Error('Could not encode recorded audio.'));
    reader.readAsDataURL(blob);
  });
}

export async function startVoiceNoteRecording() {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error('Microphone recording is not available in this browser.');
  }
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const mimeType = pickSupportedAudioMime();
  const recorder = mimeType
    ? new MediaRecorder(stream, { mimeType })
    : new MediaRecorder(stream);

  const chunks = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };
  recorder.start();

  const cleanup = () => {
    for (const track of stream.getTracks()) track.stop();
  };

  return {
    stop: () =>
      new Promise((resolve, reject) => {
        recorder.onstop = async () => {
          cleanup();
          try {
            const finalMime = recorder.mimeType || 'audio/webm';
            const blob = new Blob(chunks, { type: finalMime });
            const data = await blobToBase64(blob);
            resolve({
              fileName: `voice-note-${Date.now()}.webm`,
              mimeType: finalMime,
              sizeBytes: blob.size,
              data,
            });
          } catch (err) {
            reject(err);
          }
        };
        recorder.onerror = () => {
          cleanup();
          reject(new Error('Voice note recording failed.'));
        };
        recorder.stop();
      }),
    cancel: () => {
      try {
        recorder.stop();
      } finally {
        cleanup();
      }
    },
  };
}

// ===== DEMO CLIP AUDIO PLAYER (EXPRESSIVE GEMINI TTS + FALLBACK) =====
let activeAudioEl = null;
let activeAudioUrl = null;
let activeTtsAbort = null;

export function stopDemoSpeech() {
  if (activeTtsAbort) {
    activeTtsAbort.abort();
    activeTtsAbort = null;
  }
  if (activeAudioEl) {
    activeAudioEl.pause();
    activeAudioEl.src = '';
    activeAudioEl = null;
  }
  if (activeAudioUrl) {
    URL.revokeObjectURL(activeAudioUrl);
    activeAudioUrl = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

function speakWithBrowserFallback(scenario, onEnd) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    onEnd?.();
    return false;
  }
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(scenario.quote);
  utterance.rate = scenario.speechRate || 1.0;
  utterance.pitch = scenario.speechPitch || 1.0;
  utterance.onend = () => onEnd?.();
  utterance.onerror = () => onEnd?.();
  window.speechSynthesis.speak(utterance);
  return true;
}

export async function speakDemoScenario(scenario, { synthesizeSpeech, onEnd, muted = false } = {}) {
  stopDemoSpeech();
  if (muted) {
    onEnd?.();
    return false;
  }

  if (typeof synthesizeSpeech === 'function') {
    const controller = new AbortController();
    activeTtsAbort = controller;
    try {
      const wavBlob = await synthesizeSpeech(
        {
          text: scenario.quote,
          deliveryNote: scenario.deliveryNote || '',
          speakerRole: scenario.speakerRole || '',
          voiceName: scenario.voiceName || '',
        },
        controller.signal,
      );
      if (controller.signal.aborted) return false;
      activeTtsAbort = null;

      const url = URL.createObjectURL(wavBlob);
      activeAudioUrl = url;
      const audio = new Audio(url);
      activeAudioEl = audio;
      audio.onended = () => {
        stopDemoSpeech();
        onEnd?.();
      };
      audio.onerror = () => {
        stopDemoSpeech();
        speakWithBrowserFallback(scenario, onEnd);
      };
      await audio.play();
      return true;
    } catch (err) {
      if (err?.name === 'AbortError') return false;
      activeTtsAbort = null;
    }
  }

  return speakWithBrowserFallback(scenario, onEnd);
}
