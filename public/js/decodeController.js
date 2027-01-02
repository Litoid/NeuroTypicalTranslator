// made by alienGraphs | Decode, live voice dictation, expressive TTS, and AI training scenario controller

import {
  decodeInput,
  generateScenarios,
  getSessionApiKey,
  synthesizeSpeech,
} from './api.js';
import { speakDemoScenario, stopDemoSpeech } from './audioCapture.js';
import { startVoiceDictation } from './voiceDictation.js';

// ===== CONTROLLER FACTORY =====
export function createDecodeController({ state, render, onEnsureSoundOn }) {
  let activeDictation = null;

  function stopDictation() {
    if (activeDictation) {
      const current = activeDictation;
      activeDictation = null;
      current.stop();
    }
    state.recording = false;
  }

  async function runDecode({ quoteText, noteText, preset, demoId, attached }) {
    stopDictation();
    state.busy = true;
    state.error = null;
    state.notice = null;
    state.cardTab = 'meaning';
    render();

    try {
      const response = await decodeInput({
        text: quoteText || undefined,
        userNote: noteText || undefined,
        contextPreset: preset,
        thinkingLevel: state.thinkingDepth,
        demoId: demoId || undefined,
        media: attached ? { mimeType: attached.mimeType, data: attached.data } : undefined,
      });
      state.card = response.card;
      state.notice = response.meta?.message || null;
    } catch (err) {
      state.error = err.message || 'Could not decode this input.';
      if (err.code === 'API_KEY_REQUIRED') {
        state.byokDraft = getSessionApiKey();
        state.settingsOpen = true;
      }
    } finally {
      state.busy = false;
      render();
    }
  }

  async function handleGenerateScenarios() {
    if (state.generatingScenarios) return;
    state.generatingScenarios = true;
    state.error = null;
    state.notice = null;
    stopDemoSpeech();
    state.playingDemoId = null;
    state.loadingAudioId = null;
    render();

    try {
      const result = await generateScenarios({
        contextPreset: state.contextPreset,
        thinkingLevel: state.thinkingDepth,
      });
      if (Array.isArray(result.scenarios) && result.scenarios.length) {
        state.demos = result.scenarios.slice(0, 3);
        state.selectedDemoId = null;
      }
      if (result.meta?.message) state.notice = result.meta.message;
    } catch (err) {
      state.error = err.message || 'Could not generate new practice scenarios.';
    } finally {
      state.generatingScenarios = false;
      render();
    }
  }

  function handleToggleRecord() {
    state.error = null;
    if (state.recording && activeDictation) {
      stopDictation();
      render();
      return;
    }

    const session = startVoiceDictation({
      initialText: state.text,
      lang: state.language,
      onUpdate: (nextText) => {
        state.text = nextText;
        state.selectedDemoId = null;
        const textEl = document.getElementById('decode-text');
        if (textEl) {
          textEl.value = nextText;
          const btn = document.querySelector('[data-action="submit-decode"]');
          if (btn) btn.disabled = state.busy || (!nextText.trim() && !state.media);
        }
      },
      onEnd: () => {
        activeDictation = null;
        state.recording = false;
        render();
      },
      onError: (msg) => {
        activeDictation = null;
        state.recording = false;
        state.error = msg;
        render();
      },
    });

    if (session) {
      activeDictation = session;
      state.recording = true;
      render();
    }
  }

  async function handlePlayDemo(demoId) {
    const demo = state.demos.find((d) => d.id === demoId);
    if (!demo) return;
    if (state.playingDemoId === demoId || state.loadingAudioId === demoId) {
      stopDemoSpeech();
      state.playingDemoId = null;
      state.loadingAudioId = null;
      render();
      return;
    }
    onEnsureSoundOn?.();
    state.loadingAudioId = demoId;
    state.playingDemoId = null;
    render();

    const started = await speakDemoScenario(demo, {
      synthesizeSpeech,
      muted: false,
      onEnd: () => {
        if (state.playingDemoId === demoId || state.loadingAudioId === demoId) {
          state.playingDemoId = null;
          state.loadingAudioId = null;
          render();
        }
      },
    });

    state.loadingAudioId = null;
    if (started) {
      state.playingDemoId = demoId;
    } else {
      state.playingDemoId = null;
      state.notice = 'Voice playback is unavailable here; tap Try to fill the scene.';
    }
    render();
  }

  function handleDecodeDemo(demoId) {
    const demo = state.demos.find((d) => d.id === demoId);
    if (!demo) return;
    stopDemoSpeech();
    stopDictation();
    state.playingDemoId = null;
    state.loadingAudioId = null;
    state.selectedDemoId = demo.generated ? null : demo.id;
    state.contextPreset = demo.contextPreset || state.contextPreset;
    state.text = demo.sceneNarrative || demo.quote;
    state.media = null;
    state.trainingOpen = false;
    state.error = null;
    render();
  }

  function stopAudio() {
    stopDemoSpeech();
    state.playingDemoId = null;
    state.loadingAudioId = null;
  }

  return {
    runDecode,
    handleGenerateScenarios,
    handleToggleRecord,
    handlePlayDemo,
    handleDecodeDemo,
    stopAudio,
    stopDictation,
  };
}
