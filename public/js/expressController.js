// made by alienGraphs | Express mode & Rehearse Out Loud WebRTC session coordinator

import {
  createLiveSession,
  expressThought,
  getSessionApiKey,
} from './api.js';
import { GeminiLiveWebRtcSession } from './liveWebRtc.js';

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
      await session.start();

      const opener = state.express.card?.rehearsalPrompt;
      if (opener) {
        session.sendTextPrompt(
          `Start the role-play now by speaking this opening line aloud in character: "${opener}"`,
        );
      } else {
        session.sendTextPrompt(
          'Start the role-play now with one short, natural in-character opening sentence.',
        );
      }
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

  function handleSelectDemo(demoId) {
    const demo = state.express.demos.find((d) => d.id === demoId);
    if (!demo) return;
    state.express.selectedDemoId = demo.id;
    state.contextPreset = demo.contextPreset;
    state.express.rawThought = demo.rawThought;
    state.express.contextNote = demo.contextNote || '';
    state.express.thermometerLevel = demo.thermometerLevel || 3;
    state.express.rehearse.persona =
      DEFAULT_PERSONA_BY_PRESET[demo.contextPreset] || 'coworker';
    void runExpress({
      rawThought: demo.rawThought,
      contextNote: demo.contextNote,
      thermometerLevel: demo.thermometerLevel || 3,
      demoId: demo.id,
    });
  }

  function bindInputs(root) {
    const textEl = root.querySelector('#express-text');
    if (textEl) {
      textEl.addEventListener('input', (e) => {
        state.express.rawThought = e.target.value;
        state.express.selectedDemoId = null;
        const btn = root.querySelector('[data-action="submit-express"]');
        if (btn) {
          btn.disabled = state.express.busy || !state.express.rawThought.trim();
        }
      });
    }
    const noteEl = root.querySelector('#express-note');
    if (noteEl) {
      noteEl.addEventListener('input', (e) => {
        state.express.contextNote = e.target.value;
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
      case 'submit-express':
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
  };
}
