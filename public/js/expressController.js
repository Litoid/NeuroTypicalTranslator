// made by alienGraphs | Express mode & Rehearse Out Loud coordinator (synced to top-bar preset, bilingual voice, auto-retry)

import {
  createLiveSession,
  expressThought,
  getSessionApiKey,
  transcribeAudio,
} from './api.js';
import { startVoiceNoteRecording } from './audioCapture.js';
import { GeminiLiveWebRtcSession } from './liveWebRtc.js';

// ===== CONSTANTS =====
const PERSONA_BY_PRESET = Object.freeze({
  everyday: 'everyday',
  partner: 'partner',
  family: 'family',
  friends: 'friend',
  work: 'coworker',
});

// ===== INITIAL STATE =====
export function createInitialExpressState() {
  return {
    demos: [], selectedDemoId: null, practiceOpen: false,
    recording: false, transcribing: false, rawThought: '', contextNote: '',
    thermometerLevel: 3, busy: false, retryHint: '', card: null,
    rehearse: {
      open: false, active: false, status: 'idle', muted: false, retryHint: '',
      targetScript: '', transcriptLines: [], feedbackCards: [], selectedFeedbackIdx: 0,
    },
  };
}

// ===== FEEDBACK NORMALIZER =====
function normalizeFeedback(args, fallbackLevel) {
  const raw = args && typeof args === 'object' ? args : {};
  const n = Number(raw.thermometerCheck);
  return {
    id: `rehearse_${Date.now()}`,
    partnerReply: String(raw.partnerReply || '').trim(),
    whatLandedWell: String(raw.whatLandedWell || '').trim() || 'You stated your perspective clearly and calmly.',
    listenerPerception: String(raw.listenerPerception || '').trim() || 'Likely reads as thoughtful, honest, and easy to follow.',
    concreteTweak: String(raw.concreteTweak || '').trim() || 'Nothing needed — this phrasing already lands clearly.',
    pacingNote: String(raw.pacingNote || '').trim() || 'Take one unhurried breath before your next sentence.',
    thermometerCheck: Number.isFinite(n) ? Math.max(1, Math.min(5, Math.round(n))) : fallbackLevel,
  };
}

// ===== EXPRESS CONTROLLER =====
export function createExpressController({ state, render }) {
  let rehearseSession = null;
  let activeRecorder = null;
  const resolveActivePersona = () => PERSONA_BY_PRESET[state.contextPreset] || 'everyday';

  function appendTranscript({ text, isFinal, source }) {
    const lines = state.express.rehearse.transcriptLines;
    const role = source === 'user' ? 'You' : 'Partner';
    const last = lines[lines.length - 1];
    if (last && !last.isFinal && last.role === role) {
      last.text = text;
      last.isFinal = isFinal;
    } else {
      lines.push({ role, text, isFinal });
    }
    if (lines.length > 6) state.express.rehearse.transcriptLines = lines.slice(-6);
    render();
  }

  function pushFeedback(card) {
    const rh = state.express.rehearse;
    rh.feedbackCards = [card, ...rh.feedbackCards].slice(0, 10);
    rh.selectedFeedbackIdx = 0;
    state.notice = 'New rehearsal feedback ready.';
    render();
  }

  async function stopRehearsal() {
    if (rehearseSession) {
      const current = rehearseSession;
      rehearseSession = null;
      await current.stop();
    }
    state.express.rehearse.active = false;
    state.express.rehearse.status = 'idle';
    state.express.rehearse.muted = false;
    state.express.rehearse.retryHint = '';
    render();
  }

  async function startRehearsal() {
    const rh = state.express.rehearse;
    const activePreset = state.contextPreset;
    const activePersona = resolveActivePersona();
    state.error = null;
    state.notice = null;
    rh.open = true;
    rh.status = 'connecting';
    rh.retryHint = '';
    render();

    const cardMatchesContext =
      state.express.card &&
      state.express.card.contextPreset === activePreset &&
      (!state.express.rawThought.trim() ||
        state.express.card.rawThought?.trim() === state.express.rawThought.trim());

    const script =
      rh.targetScript.trim() ||
      (cardMatchesContext ? state.express.card?.phrasings?.[0]?.phrasing : '') ||
      state.express.rawThought.trim();

    const onRetry = ({ attempt, maxAttempts }) => {
      rh.retryHint = `Retrying (${attempt}/${maxAttempts})...`;
      render();
    };

    try {
      const sessionInfo = await createLiveSession(
        {
          mode: 'rehearse',
          contextPreset: activePreset,
          thinkingLevel: state.thinkingDepth,
          persona: activePersona,
          targetScript: script,
          thermometerLevel: state.express.thermometerLevel,
        },
        { onRetry },
      );

      const session = new GeminiLiveWebRtcSession({
        sessionInfo,
        contextPreset: activePreset,
        thinkingLevel: state.thinkingDepth,
        whisperEnabled: true,
        includeModelTranscript: true,
        refreshToken: async (interactionId) =>
          createLiveSession({
            interactionId,
            mode: 'rehearse',
            contextPreset: activePreset,
            thinkingLevel: state.thinkingDepth,
            persona: activePersona,
            targetScript: script,
            thermometerLevel: state.express.thermometerLevel,
          }),
        onStatus: (nextStatus) => {
          rh.status = nextStatus;
          rh.retryHint = '';
          if (nextStatus === 'listening' || nextStatus === 'decoding' || nextStatus === 'reconnecting') {
            rh.active = true;
          } else if (nextStatus === 'idle' || nextStatus === 'disconnected' || nextStatus === 'error') {
            rh.active = false;
          }
          render();
        },
        onTranscript: appendTranscript,
        onToolCall: ({ name, args }) => {
          if (name !== 'emit_rehearsal_feedback') return false;
          pushFeedback(normalizeFeedback(args, state.express.thermometerLevel));
          return true;
        },
        onError: (msg) => {
          state.error = msg;
          render();
        },
      });

      rehearseSession = session;
      const opener = cardMatchesContext ? state.express.card?.rehearsalPrompt : '';
      const openerPrompt = opener
        ? `Start the role-play now as my ${activePersona} (${activePreset} context) by speaking this opening line aloud in character: "${opener}"`
        : `Start the role-play now strictly as my ${activePersona} in a ${activePreset} context with one short, natural in-character opening sentence matching the user's language.`;
      session.sendTextPrompt(openerPrompt);
      await session.start();
      rh.active = true;
      rh.status = 'listening';
      rh.retryHint = '';
      render();
    } catch (err) {
      await stopRehearsal();
      state.error = err.message || 'Could not start Rehearse Out Loud.';
      if (err.code === 'API_KEY_REQUIRED') {
        state.byokDraft = getSessionApiKey();
        state.settingsOpen = true;
      }
      render();
    }
  }

  async function runExpress({ rawThought, contextNote, thermometerLevel, demoId }) {
    state.express.busy = true;
    state.express.retryHint = '';
    state.error = null;
    state.notice = null;
    render();

    try {
      const response = await expressThought(
        {
          rawThought,
          contextNote: contextNote || undefined,
          contextPreset: state.contextPreset,
          thinkingLevel: state.thinkingDepth,
          thermometerLevel,
          demoId: demoId || undefined,
        },
        {
          onRetry: ({ attempt, maxAttempts }) => {
            state.express.retryHint = `Retrying (${attempt}/${maxAttempts})...`;
            render();
          },
        },
      );
      state.express.card = response.card;
      if (response.card?.phrasings?.[0]?.phrasing) {
        state.express.rehearse.targetScript = response.card.phrasings[0].phrasing;
      }
      state.notice = response.meta?.message || null;
    } catch (err) {
      state.error = err.message || 'Could not generate phrasings.';
      if (err.code === 'API_KEY_REQUIRED') {
        state.byokDraft = getSessionApiKey();
        state.settingsOpen = true;
      }
    } finally {
      state.express.busy = false;
      state.express.retryHint = '';
      render();
    }
  }

  function stopExpressDictation() {
    if (activeRecorder) {
      try { activeRecorder.cancel(); } catch { /* ignore */ }
      activeRecorder = null;
    }
    state.express.recording = false;
    state.express.transcribing = false;
  }

  async function toggleExpressVoice() {
    state.error = null;
    if (state.express.transcribing) return;

    if (state.express.recording && activeRecorder) {
      const current = activeRecorder;
      activeRecorder = null;
      state.express.recording = false;
      state.express.transcribing = true;
      render();

      try {
        const clip = await current.stop();
        const res = await transcribeAudio({ mimeType: clip.mimeType, data: clip.data });
        if (res?.text) {
          state.express.rawThought = [state.express.rawThought.trim(), res.text.trim()]
            .filter(Boolean)
            .join(' ');
          state.express.selectedDemoId = null;
        }
      } catch (err) {
        state.error = err?.message || 'Could not transcribe voice note.';
        if (err?.code === 'API_KEY_REQUIRED') {
          state.byokDraft = getSessionApiKey();
          state.settingsOpen = true;
        }
      } finally {
        state.express.transcribing = false;
        render();
      }
      return;
    }

    try {
      activeRecorder = await startVoiceNoteRecording();
      state.express.recording = true;
      render();
    } catch (err) {
      state.error = err?.message || 'Could not access microphone.';
      render();
    }
  }

  function handleSelectDemo(demoId) {
    const demo = state.express.demos.find((d) => d.id === demoId);
    if (!demo) return;
    stopExpressDictation();
    state.express.selectedDemoId = demo.id;
    state.contextPreset = demo.contextPreset;
    state.express.rawThought = demo.rawThought;
    state.express.contextNote = demo.contextNote || '';
    state.express.thermometerLevel = demo.thermometerLevel || 3;
    state.express.rehearse.targetScript = '';
    state.express.practiceOpen = false;
    state.error = null;
    render();
  }

  function bindInputs(root) {
    const textEl = root.querySelector('#express-text');
    if (textEl) {
      textEl.addEventListener('input', (e) => {
        state.express.rawThought = e.target.value;
        state.express.selectedDemoId = null;
        const btn = root.querySelector('[data-action="submit-express"]');
        if (btn) {
          btn.disabled =
            state.express.busy ||
            state.express.recording ||
            state.express.transcribing ||
            !state.express.rawThought.trim();
        }
      });
    }
  }

  function handleAction(target) {
    if (target.dataset.expressDemo) {
      handleSelectDemo(target.dataset.expressDemo);
      return true;
    }

    if (target.dataset.thermometer) {
      state.express.thermometerLevel = Math.max(
        1,
        Math.min(5, Number(target.dataset.thermometer) || 3),
      );
      render();
      return true;
    }

    if (target.dataset.rehearseScript) {
      state.express.rehearse.targetScript = target.dataset.rehearseScript;
      state.express.rehearse.open = true;
      render();
      return true;
    }

    if (target.dataset.rehearseFeedbackIdx !== undefined) {
      state.express.rehearse.selectedFeedbackIdx = Number(target.dataset.rehearseFeedbackIdx) || 0;
      render();
      return true;
    }

    switch (target.dataset.action) {
      case 'toggle-express-practice':
        state.express.practiceOpen = !state.express.practiceOpen;
        render();
        return true;
      case 'toggle-express-voice':
        void toggleExpressVoice();
        return true;
      case 'submit-express':
        stopExpressDictation();
        void runExpress({
          rawThought: state.express.rawThought,
          contextNote: state.express.contextNote,
          thermometerLevel: state.express.thermometerLevel,
          demoId: state.express.selectedDemoId,
        });
        return true;
      case 'toggle-rehearse-drawer':
        state.express.rehearse.open = !state.express.rehearse.open;
        render();
        return true;
      case 'rehearse-toggle':
        if (state.express.rehearse.active || state.express.rehearse.status === 'connecting') {
          void stopRehearsal();
        } else {
          void startRehearsal();
        }
        return true;
      case 'rehearse-mute':
        state.express.rehearse.muted = !state.express.rehearse.muted;
        rehearseSession?.setMuted(state.express.rehearse.muted);
        render();
        return true;
      case 'rehearse-feedback-now':
        if (rehearseSession) {
          rehearseSession.sendTextPrompt(
            'Respond briefly in character to what I just practiced and immediately call emit_rehearsal_feedback.',
          );
          state.express.rehearse.status = 'decoding';
          render();
        }
        return true;
      default:
        return false;
    }
  }

  return {
    bindInputs,
    handleAction,
    stopRehearsal,
    stopExpressDictation,
  };
}
