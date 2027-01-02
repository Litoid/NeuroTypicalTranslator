// made by alienGraphs | Interpreter Companion Live coordinator (mic, front/back camera flip, captions, auto-retry)

import { createLiveSession, getSessionApiKey } from './api.js';
import { startCameraVisualCues } from './liveCamera.js';
import { GeminiLiveWebRtcSession } from './liveWebRtc.js';

// ===== INITIAL LIVE STATE =====
export function createInitialLiveState() {
  return {
    active: false,
    status: 'idle',
    muted: false,
    cameraOn: false,
    cameraBusy: false,
    facingMode: 'environment',
    retryHint: '',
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
    state.live.cameraBusy = false;
    render();
  }

  async function openCameraWithMode(mode) {
    state.live.cameraBusy = true;
    state.error = null;
    render();

    if (cameraController) {
      cameraController.stop();
      cameraController = null;
    }

    try {
      cameraController = await startCameraVisualCues({
        facingMode: mode,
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
      state.live.facingMode = mode;
      state.live.cameraOn = true;
      state.live.cameraBusy = false;
      render();
      attachCameraPreview();
    } catch (err) {
      state.live.cameraOn = false;
      state.live.cameraBusy = false;
      state.error = err?.message || 'Could not access camera.';
      render();
    }
  }

  async function toggleCamera() {
    if (state.live.cameraBusy) return;
    if (state.live.cameraOn) {
      await stopCamera();
      return;
    }
    await openCameraWithMode(state.live.facingMode);
  }

  async function flipCamera() {
    if (state.live.cameraBusy) return;
    const nextMode = state.live.facingMode === 'environment' ? 'user' : 'environment';
    await openCameraWithMode(nextMode);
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
    state.live.retryHint = '';
    render();
  }

  async function startSession() {
    state.error = null;
    state.notice = null;
    state.live.status = 'connecting';
    state.live.retryHint = '';
    state.live.muted = false;
    render();

    const voiceReplyEnabled = !state.soundMuted;
    const onRetry = ({ attempt, maxAttempts }) => {
      state.live.retryHint = `Busy (${attempt}/${maxAttempts})`;
      render();
    };

    try {
      const sessionInfo = await createLiveSession(
        {
          contextPreset: state.contextPreset,
          thinkingLevel: state.thinkingDepth,
          whisperEnabled: voiceReplyEnabled,
        },
        { onRetry },
      );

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
          state.live.retryHint = '';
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
      state.live.retryHint = '';
      render();
    } catch (err) {
      if (liveSession) {
        await liveSession.stop().catch(() => {});
        liveSession = null;
      }
      state.live.active = false;
      state.live.status = 'idle';
      state.live.retryHint = '';
      state.error = err?.message || 'Could not start Live session.';
      if (err?.code === 'API_KEY_REQUIRED') {
        state.byokDraft = getSessionApiKey();
        state.settingsOpen = true;
      }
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
      case 'live-flip-camera':
        void flipCamera();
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
