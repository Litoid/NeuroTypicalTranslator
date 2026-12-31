// made by alienGraphs | Client-side state store and event coordinator for NeuroTypicalTranslator

import {
  decodeInput,
  fetchDemos,
  fetchExpressDemos,
  fetchHealth,
  getSessionApiKey,
  readFileAsAttachedMedia,
  setSessionApiKey,
} from './api.js';
import {
  speakDemoScenario,
  startVoiceNoteRecording,
  stopDemoSpeech,
} from './audioCapture.js';
import { createExpressController, createInitialExpressState } from './expressController.js';
import { esc, icon } from './icons.js';
import { createInitialLiveState, createLiveController } from './liveController.js';
import { renderTranslationCard } from './renderCard.js';
import { renderExpressView } from './renderExpress.js';
import { renderLiveView } from './renderLive.js';
import {
  renderDecodeComposer,
  renderDemoStrip,
  renderModeDock,
  renderPhasePlaceholder,
  renderSettingsModal,
  renderTopBar,
} from './renderViews.js';

// ===== STATE =====
const state = {
  activeMode: 'decode',
  contextPreset: 'work',
  thinkingDepth: 'low',
  calmMode: false,
  darkMode: false,
  settingsOpen: false,
  serverKeyActive: false,
  byokDraft: '',
  demos: [],
  selectedDemoId: null,
  playingDemoId: null,
  text: '',
  userNote: '',
  media: null,
  recording: false,
  busy: false,
  card: null,
  lensOpen: false,
  copiedId: null,
  notice: null,
  error: null,
  live: createInitialLiveState(),
  express: createInitialExpressState(),
};

let activeRecorder = null;
const root = document.getElementById('app');
const liveCtrl = createLiveController({ state, render });
const expressCtrl = createExpressController({ state, render });

// ===== RENDER =====
function syncDocumentAttributes() {
  document.documentElement.dataset.theme = state.darkMode ? 'dark' : 'light';
  document.documentElement.dataset.calm = state.calmMode ? 'true' : 'false';
}

function render() {
  syncDocumentAttributes();

  const errorBanner = state.error
    ? `<div class="status-banner error" role="alert">${icon('alert', 18)}<span>${esc(state.error)}</span></div>`
    : '';
  const noticeBanner = state.notice
    ? `<div class="status-banner info" role="status">${icon('info', 18)}<span>${esc(state.notice)}</span></div>`
    : '';

  const mainHtml =
    state.activeMode === 'decode'
      ? `
        ${renderDemoStrip(state)}
        ${renderDecodeComposer(state)}
        ${errorBanner}
        ${noticeBanner}
        ${renderTranslationCard(state.card, { lensOpen: state.lensOpen, copiedId: state.copiedId })}
      `
      : state.activeMode === 'live'
        ? renderLiveView(state)
        : state.activeMode === 'express'
          ? renderExpressView(state)
          : renderPhasePlaceholder(state.activeMode);

  root.innerHTML = `
    <div class="app-shell">
      ${renderTopBar(state)}
      <div class="workspace-body">
        ${renderModeDock(state.activeMode)}
        <main class="main-column">${mainHtml}</main>
      </div>
      ${renderSettingsModal(state)}
    </div>`;

  bindInputs();
  expressCtrl.bindInputs(root);
  liveCtrl.attachCameraPreview();
}

function bindInputs() {
  const textEl = document.getElementById('decode-text');
  if (textEl) {
    textEl.addEventListener('input', (e) => {
      state.text = e.target.value;
      state.selectedDemoId = null;
      const btn = root.querySelector('[data-action="submit-decode"]');
      if (btn) {
        btn.disabled =
          state.busy || state.recording || (!state.text.trim() && !state.media);
      }
    });
  }

  const noteEl = document.getElementById('decode-note');
  if (noteEl) {
    noteEl.addEventListener('input', (e) => {
      state.userNote = e.target.value;
    });
  }

  const byokEl = document.getElementById('byok-input');
  if (byokEl) {
    byokEl.addEventListener('input', (e) => {
      state.byokDraft = e.target.value;
    });
  }

  const fileEl = document.getElementById('clip-file-input');
  if (fileEl) {
    fileEl.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      state.error = null;
      try {
        state.media = await readFileAsAttachedMedia(file);
        state.selectedDemoId = null;
      } catch (err) {
        state.error = err.message || 'Could not load selected clip.';
      }
      render();
    });
  }
}

// ===== ACTIONS =====
async function runDecode({ quoteText, noteText, preset, demoId, attached }) {
  state.busy = true;
  state.error = null;
  state.notice = null;
  state.lensOpen = false;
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

async function handleToggleRecord() {
  state.error = null;
  if (state.recording && activeRecorder) {
    try {
      state.media = await activeRecorder.stop();
    } catch (err) {
      state.error = err.message || 'Recording failed.';
    } finally {
      activeRecorder = null;
      state.recording = false;
      render();
    }
    return;
  }

  try {
    activeRecorder = await startVoiceNoteRecording();
    state.recording = true;
  } catch (err) {
    state.error = err.message || 'Could not access microphone.';
  }
  render();
}

function handlePlayDemo(demoId) {
  const demo = state.demos.find((d) => d.id === demoId);
  if (!demo) return;
  if (state.playingDemoId === demoId) {
    stopDemoSpeech();
    state.playingDemoId = null;
    render();
    return;
  }
  state.playingDemoId = demoId;
  render();
  const ok = speakDemoScenario(demo, () => {
    if (state.playingDemoId === demoId) {
      state.playingDemoId = null;
      render();
    }
  });
  if (!ok) {
    state.playingDemoId = null;
    state.notice = 'Voice synthesis is unavailable here; tap the sparkle button to decode.';
    render();
  }
}

function handleDecodeDemo(demoId) {
  const demo = state.demos.find((d) => d.id === demoId);
  if (!demo) return;
  state.selectedDemoId = demo.id;
  state.contextPreset = demo.contextPreset;
  state.text = demo.quote;
  state.userNote = `${demo.speakerRole}. ${demo.deliveryNote}`;
  state.media = null;
  void runDecode({
    quoteText: state.text,
    noteText: state.userNote,
    preset: demo.contextPreset,
    demoId: demo.id,
    attached: null,
  });
}

// ===== DELEGATED CLICK ROUTER =====
root.addEventListener('click', async (event) => {
  const target = event.target.closest('button, [data-action="close-settings-backdrop"]');
  if (!target) return;

  if (target.dataset.action === 'close-settings-backdrop' && event.target === target) {
    state.settingsOpen = false;
    render();
    return;
  }

  if (target.dataset.preset) {
    state.contextPreset = target.dataset.preset;
    render();
    return;
  }

  if (target.dataset.mode) {
    if (state.activeMode === 'express' && target.dataset.mode !== 'express') {
      void expressCtrl.stopRehearsal();
    }
    state.activeMode = target.dataset.mode;
    render();
    return;
  }

  if (target.dataset.depth) {
    state.thinkingDepth = target.dataset.depth === 'medium' ? 'medium' : 'low';
    render();
    return;
  }

  if (target.dataset.playDemo) {
    handlePlayDemo(target.dataset.playDemo);
    return;
  }

  if (target.dataset.decodeDemo) {
    handleDecodeDemo(target.dataset.decodeDemo);
    return;
  }

  if (liveCtrl.handleAction(target) || expressCtrl.handleAction(target)) {
    return;
  }

  if (target.dataset.copyId) {
    const cid = target.dataset.copyId;
    try {
      await navigator.clipboard.writeText(target.dataset.copyText || '');
      state.copiedId = cid;
      render();
      setTimeout(() => {
        if (state.copiedId === cid) {
          state.copiedId = null;
          render();
        }
      }, 1500);
    } catch {
      // Clipboard blocked in restricted context.
    }
    return;
  }

  switch (target.dataset.action) {
    case 'toggle-depth':
      state.thinkingDepth = state.thinkingDepth === 'low' ? 'medium' : 'low';
      render();
      break;
    case 'toggle-calm':
      state.calmMode = !state.calmMode;
      render();
      break;
    case 'toggle-dark':
      state.darkMode = !state.darkMode;
      render();
      break;
    case 'open-settings':
      state.byokDraft = getSessionApiKey();
      state.settingsOpen = true;
      render();
      break;
    case 'close-settings':
      state.settingsOpen = false;
      render();
      break;
    case 'save-byok':
      setSessionApiKey(state.byokDraft);
      state.settingsOpen = false;
      render();
      fetchHealth()
        .then((h) => {
          state.serverKeyActive = Boolean(h.apiKeyConfigured);
          render();
        })
        .catch(() => {});
      break;
    case 'pick-file':
      document.getElementById('clip-file-input')?.click();
      break;
    case 'remove-media':
      state.media = null;
      render();
      break;
    case 'toggle-record':
      void handleToggleRecord();
      break;
    case 'submit-decode':
      void runDecode({
        quoteText: state.text,
        noteText: state.userNote,
        preset: state.contextPreset,
        demoId: state.selectedDemoId,
        attached: state.media,
      });
      break;
    case 'toggle-lens':
      state.lensOpen = !state.lensOpen;
      render();
      break;
    default:
      break;
  }
});

// ===== BOOTSTRAP =====
render();
fetchHealth()
  .then((health) => {
    state.serverKeyActive = Boolean(health.apiKeyConfigured);
    state.thinkingDepth = health.defaultThinkingLevel || 'low';
    render();
  })
  .catch(() => {});

fetchDemos()
  .then((demos) => {
    state.demos = demos;
    render();
  })
  .catch(() => {});

fetchExpressDemos()
  .then((demos) => {
    state.express.demos = demos;
    render();
  })
  .catch(() => {});
