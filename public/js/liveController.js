// made by alienGraphs | Live Listen session coordinator (WebRTC, camera cues, whisper, previews)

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
    whisperEnabled: false,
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

  function appendTranscript({ text, isFinal }) {
    const lines = state.live.transcriptLines;
    const last = lines[lines.length - 1];
    if (last && !last.isFinal) {
      last.text = text;
      last.isFinal = isFinal;
    } else {
      lines.push({ text, isFinal });
    }
    if (lines.length > 6) {
      state.live.transcriptLines = lines.slice(-6);
    }
    render();
  }

  function pushLiveCard(card) {
    state.live.cards = [card, ...state.live.cards].slice(0, 12);
    state.live.selectedCardIdx = 0;
    state.lensOpen = false;
    state.notice = 'New live Translation Card decoded.';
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
    render();

    try {
      const sessionInfo = await createLiveSession({
        contextPreset: state.contextPreset,
        thinkingLevel: state.thinkingDepth,
        whisperEnabled: state.live.whisperEnabled,
      });

      const session = new GeminiLiveWebRtcSession({
        sessionInfo,
        contextPreset: state.contextPreset,
        thinkingLevel: state.thinkingDepth,
        whisperEnabled: state.live.whisperEnabled,
        refreshToken: async (interactionId) =>
          createLiveSession({
            interactionId,
            contextPreset: state.contextPreset,
            thinkingLevel: state.thinkingDepth,
            whisperEnabled: state.live.whisperEnabled,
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
      state.notice =
        'Live Listen active. Silent visual cards will appear on speaker pauses or when you tap Decode Now.';
      render();
    } catch (err) {
      if (liveSession) {
        await liveSession.stop().catch(() => {});
        liveSession = null;
      }
      state.live.active = false;
      state.live.status = 'idle';
      state.error = err?.message || 'Could not start Live Listen.';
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
      state.notice = 'Camera Visual Cues turned off.';
      render();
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
      state.notice = liveSession
        ? 'Camera Visual Cues streaming at ≤1 FPS over DataChannel (zero renegotiation).'
        : 'Camera preview ready — start Live Listen to stream visual cues at ≤1 FPS.';
      render();
      attachCameraPreview();
    } catch (err) {
      state.live.cameraOn = false;
      state.error = err?.message || 'Could not access camera.';
      render();
    }
  }

  function toggleWhisper() {
    state.live.whisperEnabled = !state.live.whisperEnabled;
    if (liveSession) {
      liveSession.setWhisperEnabled(state.live.whisperEnabled);
    }
    state.notice = state.live.whisperEnabled
      ? 'Earpiece Whisper ON. Put in headphones to avoid echo.'
      : 'Silent Visual Mode ON (audio output muted).';
    render();
  }

  function toggleMute() {
    state.live.muted = !state.live.muted;
    if (liveSession) {
      liveSession.setMuted(state.live.muted);
    }
    render();
  }

  function triggerDecodeNow() {
    if (!liveSession) return;
    const sent = liveSession.triggerDecodeNow();
    if (!sent) {
      state.error = 'Live channel is still connecting — try Decode Now in a moment.';
      render();
    }
  }

  async function previewSampleLiveCard() {
    state.error = null;
    state.notice = null;
    const demo =
      state.demos.find((d) => d.contextPreset === state.contextPreset) ||
      state.demos[0];
    if (!demo) {
      state.error = 'Demo scenarios are still loading.';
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
      state.live.transcriptLines = [{ text: demo.quote, isFinal: true }];
      pushLiveCard({ ...response.card, source: response.card.source || 'sample_preview' });
      state.notice =
        'Showing a simulated live card preview. Tap Start Live Listen with a Gemini API key for real-time audio.';
      render();
    } catch (err) {
      state.error = err?.message || 'Could not load preview card.';
      render();
    }
  }

  function selectCard(idx) {
    if (idx >= 0 && idx < state.live.cards.length) {
      state.live.selectedCardIdx = idx;
      state.lensOpen = false;
      render();
    }
  }

  function handleAction(target) {
    if (target.dataset.liveCardIdx !== undefined) {
      selectCard(Number(target.dataset.liveCardIdx));
      return true;
    }
    switch (target.dataset.action) {
      case 'live-toggle-session':
        void (state.live.active ? stopSession() : startSession());
        return true;
      case 'live-decode-now':
        triggerDecodeNow();
        return true;
      case 'live-toggle-camera':
        void toggleCamera();
        return true;
      case 'live-toggle-whisper':
        toggleWhisper();
        return true;
      case 'live-toggle-mute':
        toggleMute();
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
    handleAction,
  };
}
