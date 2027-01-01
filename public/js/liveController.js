// made by alienGraphs | Gemini Live-style session coordinator (listen & reply, mic mute, camera cues)

import { createLiveSession, decodeInput, getSessionApiKey } from './api.js';
import { startCameraVisualCues } from './liveCamera.js';
import { GeminiLiveWebRtcSession } from './liveWebRtc.js';

// ===== INITIAL LIVE STATE =====
export function createInitialLiveState() {
  return {
    active: false,
    status: 'idle',
    muted: false,
    cameraOn: false,
    transcriptLines: [],
    cards: [],
    selectedCardIdx: 0,
  };
}

// ===== LIVE CONTROLLER =====
export function createLiveController({ state, render }) {
  let liveSession = null;
  let cameraController = null;

  function attachCameraPreview() {
    if (!cameraController?.stream) return;
    const videoEl = document.getElementById('live-camera-preview');
    if (videoEl && videoEl.srcObject !== cameraController.stream) {
      videoEl.srcObject = cameraController.stream;
      videoEl.play().catch(() => {});
    }
  }

  function appendTranscript({ text, isFinal, source = 'user' }) {
    const lines = state.live.transcriptLines;
    const last = lines[lines.length - 1];
    if (last && !last.isFinal && last.source === source) {
      last.text = text;
      last.isFinal = isFinal;
    } else {
      lines.push({ text, isFinal, source });
    }
    if (lines.length > 6) {
      state.live.transcriptLines = lines.slice(-6);
    }
    render();
  }

  function pushLiveCard(card) {
    state.live.cards = [card, ...state.live.cards].slice(0, 12);
    state.live.selectedCardIdx = 0;
    state.cardTab = 'meaning';
    render();
  }

  async function stopCamera() {
    if (cameraController) {
      cameraController.stop();
      cameraController = null;
    }
    state.live.cameraOn = false;
    render();
  }

  async function stopSession() {
    if (liveSession) {
      const current = liveSession;
      liveSession = null;
      await current.stop();
    }
    await stopCamera();
    state.live.active = false;
    state.live.status = 'idle';
    state.live.muted = false;
    render();
  }

  async function startSession() {
    state.error = null;
    state.notice = null;
    state.live.status = 'connecting';
    state.live.muted = false;
    render();

    const voiceReplyEnabled = !state.soundMuted;

    try {
      const sessionInfo = await createLiveSession({
        contextPreset: state.contextPreset,
        thinkingLevel: state.thinkingDepth,
        whisperEnabled: voiceReplyEnabled,
      });

      const session = new GeminiLiveWebRtcSession({
        sessionInfo,
        contextPreset: state.contextPreset,
        thinkingLevel: state.thinkingDepth,
        whisperEnabled: voiceReplyEnabled,
        includeModelTranscript: true,
        refreshToken: async (interactionId) =>
          createLiveSession({
            interactionId,
            contextPreset: state.contextPreset,
            thinkingLevel: state.thinkingDepth,
            whisperEnabled: !state.soundMuted,
          }),
        onStatus: (nextStatus) => {
          state.live.status = nextStatus;
          if (nextStatus === 'listening' || nextStatus === 'decoding' || nextStatus === 'reconnecting') {
            state.live.active = true;
          } else if (nextStatus === 'idle' || nextStatus === 'disconnected' || nextStatus === 'error') {
            state.live.active = false;
          }
          render();
        },
        onTranscript: appendTranscript,
        onCard: pushLiveCard,
        onError: (msg) => {
          state.error = msg;
          render();
        },
      });

      liveSession = session;
      await session.start();
      state.live.active = true;
      state.live.status = 'listening';
      render();
    } catch (err) {
      if (liveSession) {
        await liveSession.stop().catch(() => {});
        liveSession = null;
      }
      state.live.active = false;
      state.live.status = 'idle';
      state.error = err?.message || 'Could not start Live session.';
      if (err?.code === 'API_KEY_REQUIRED') {
        state.byokDraft = getSessionApiKey();
        state.settingsOpen = true;
      }
      render();
    }
  }

  async function toggleCamera() {
    state.error = null;
    if (state.live.cameraOn) {
      await stopCamera();
      return;
    }

    try {
      cameraController = await startCameraVisualCues({
        onFrame: (jpegBase64) => {
          if (liveSession) {
            liveSession.sendVideoFrame(jpegBase64);
          }
        },
        onError: () => {
          state.error = 'Camera frame capture hit an error.';
          render();
        },
      });
      state.live.cameraOn = true;
      render();
      attachCameraPreview();
    } catch (err) {
      state.live.cameraOn = false;
      state.error = err?.message || 'Could not access camera.';
      render();
    }
  }

  function toggleMic() {
    if (!state.live.active) {
      void startSession();
      return;
    }
    state.live.muted = !state.live.muted;
    if (liveSession) {
      liveSession.setMuted(state.live.muted);
    }
    render();
  }

  function syncSoundMuted(muted) {
    if (liveSession) {
      liveSession.setWhisperEnabled(!muted);
    }
  }

  async function previewSampleLiveCard() {
    state.error = null;
    state.notice = null;
    const demo =
      state.demos.find((d) => d.contextPreset === state.contextPreset) ||
      state.demos[0];
    if (!demo) {
      state.error = 'Practice scenarios are still loading.';
      render();
      return;
    }
    try {
      const response = await decodeInput({
        demoId: demo.id,
        text: demo.quote,
        userNote: `${demo.speakerRole}. ${demo.deliveryNote}`,
        contextPreset: demo.contextPreset,
        thinkingLevel: state.thinkingDepth,
      });
      state.live.transcriptLines = [
        { text: demo.quote, isFinal: true, source: 'user' },
        { text: response.card.summaryHeadline, isFinal: true, source: 'model' },
      ];
      pushLiveCard({ ...response.card, source: response.card.source || 'sample_preview' });
    } catch (err) {
      state.error = err?.message || 'Could not load preview card.';
      render();
    }
  }

  function selectCard(idx) {
    if (idx >= 0 && idx < state.live.cards.length) {
      state.live.selectedCardIdx = idx;
      state.cardTab = 'meaning';
      render();
    }
  }

  function handleAction(target) {
    if (target.dataset.liveCardIdx !== undefined) {
      selectCard(Number(target.dataset.liveCardIdx));
      return true;
    }
    switch (target.dataset.action) {
      case 'live-mic-btn':
        toggleMic();
        return true;
      case 'live-stop-session':
        void stopSession();
        return true;
      case 'live-toggle-camera':
        void toggleCamera();
        return true;
      case 'live-preview-sample':
        void previewSampleLiveCard();
        return true;
      default:
        return false;
    }
  }

  return {
    attachCameraPreview,
    stopSession,
    syncSoundMuted,
    handleAction,
  };
}
