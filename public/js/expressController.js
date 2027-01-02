// made by alienGraphs | Express mode & Rehearse Out Loud WebRTC session coordinator

import {
  createLiveSession,
  expressThought,
  getSessionApiKey,
} from './api.js';
import { GeminiLiveWebRtcSession } from './liveWebRtc.js';
import { startVoiceDictation } from './voiceDictation.js';

// ===== CONSTANTS =====
const DEFAULT_PERSONA_BY_PRESET = Object.freeze({
  work: 'coworker',
  partner: 'partner',
  friends: 'friend',
  everyday: 'coworker',
});

// ===== INITIAL STATE =====
export function createInitialExpressState() {
  return {
    demos: [],
    selectedDemoId: null,
    practiceOpen: false,
    recording: false,
    rawThought: '',
    contextNote: '',
    thermometerLevel: 3,
    busy: false,
    card: null,
    rehearse: {
      open: false,
      active: false,
      status: 'idle',
      muted: false,
      persona: 'coworker',
      targetScript: '',
      transcriptLines: [],
      feedbackCards: [],
      selectedFeedbackIdx: 0,
    },
  };
}

// ===== FEEDBACK NORMALIZER =====
function normalizeFeedback(args, fallbackLevel) {
  const raw = args && typeof args === 'object' ? args : {};
  const levelNum = Number(raw.thermometerCheck);
  const thermometerCheck = Number.isFinite(levelNum)
    ? Math.max(1, Math.min(5, Math.round(levelNum)))
    : fallbackLevel;

  return {
    id: `rehearse_${Date.now()}`,
    partnerReply: String(raw.partnerReply || '').trim(),
    whatLandedWell:
      String(raw.whatLandedWell || '').trim() ||
      'You stated your perspective clearly and calmly.',
    listenerPerception:
      String(raw.listenerPerception || '').trim() ||
      'Likely reads as thoughtful, honest, and easy to follow.',
    concreteTweak:
      String(raw.concreteTweak || '').trim() ||
      'Nothing needed — this phrasing already lands clearly.',
    pacingNote:
      String(raw.pacingNote || '').trim() ||
      'Take one unhurried breath before your next sentence.',
    thermometerCheck,
  };
}

// ===== EXPRESS CONTROLLER =====
export function createExpressController({ state, render }) {
  let rehearseSession = null;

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
    if (lines.length > 6) {
      state.express.rehearse.transcriptLines = lines.slice(-6);
    }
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
    render();
  }

  async function startRehearsal() {
    const rh = state.express.rehearse;
    state.error = null;
    state.notice = null;
    rh.open = true;
    rh.status = 'connecting';
    render();

    const script =
      rh.targetScript.trim() ||
      state.express.card?.phrasings?.[0]?.phrasing ||
      state.express.rawThought.trim();

    try {
      const sessionInfo = await createLiveSession({
        mode: 'rehearse',
        contextPreset: state.contextPreset,
        thinkingLevel: state.thinkingDepth,
        persona: rh.persona,
        targetScript: script,
        thermometerLevel: state.express.thermometerLevel,
      });

      const session = new GeminiLiveWebRtcSession({
        sessionInfo,
        contextPreset: state.contextPreset,
        thinkingLevel: state.thinkingDepth,
        whisperEnabled: true,
        includeModelTranscript: true,
        refreshToken: async (interactionId) =>
          createLiveSession({
            interactionId,
            mode: 'rehearse',
            contextPreset: state.contextPreset,
            thinkingLevel: state.thinkingDepth,
            persona: rh.persona,
            targetScript: script,
            thermometerLevel: state.express.thermometerLevel,
          }),
        onStatus: (nextStatus) => {
          rh.status = nextStatus;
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
      const opener = state.express.card?.rehearsalPrompt;
      const openerPrompt = opener
        ? `Start the role-play now by speaking this opening line aloud in character: "${opener}"`
        : 'Start the role-play now with one short, natural in-character opening sentence.';
      session.sendTextPrompt(openerPrompt);
      await session.start();
      rh.active = true;
      rh.status = 'listening';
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
    state.error = null;
    state.notice = null;
    render();

    try {
      const response = await expressThought({
        rawThought,
        contextNote: contextNote || undefined,
        contextPreset: state.contextPreset,
        thinkingLevel: state.thinkingDepth,
        thermometerLevel,
        demoId: demoId || undefined,
      });
      state.express.card = response.card;
      state.express.rehearse.persona =
        DEFAULT_PERSONA_BY_PRESET[state.contextPreset] || 'coworker';
      if (!state.express.rehearse.targetScript && response.card?.phrasings?.[0]?.phrasing) {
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
      render();
    }
  }

  let activeDictation = null;

  function stopExpressDictation() {
    if (activeDictation) {
      const current = activeDictation;
      activeDictation = null;
      current.stop();
    }
    state.express.recording = false;
  }

  function toggleExpressVoice() {
    state.error = null;
    if (state.express.recording && activeDictation) {
      stopExpressDictation();
      render();
      return;
    }

    const session = startVoiceDictation({
      initialText: state.express.rawThought,
      lang: state.language,
      onUpdate: (nextText) => {
        state.express.rawThought = nextText;
        state.express.selectedDemoId = null;
        const textEl = document.getElementById('express-text');
        if (textEl) {
          textEl.value = nextText;
          const btn = document.querySelector('[data-action="submit-express"]');
          if (btn) btn.disabled = state.express.busy || !nextText.trim();
        }
      },
      onEnd: () => {
        activeDictation = null;
        state.express.recording = false;
        render();
      },
      onError: (msg) => {
        activeDictation = null;
        state.express.recording = false;
        state.error = msg;
        render();
      },
    });

    if (session) {
      activeDictation = session;
      state.express.recording = true;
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
    state.express.rehearse.persona =
      DEFAULT_PERSONA_BY_PRESET[demo.contextPreset] || 'coworker';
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
            state.express.busy || state.express.recording || !state.express.rawThought.trim();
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

    if (target.dataset.rehearsePersona) {
      state.express.rehearse.persona = target.dataset.rehearsePersona;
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
        toggleExpressVoice();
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
