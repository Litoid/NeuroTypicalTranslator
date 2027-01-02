// made by alienGraphs | Client-side state store and event coordinator for NeuroTypicalTranslator

import {
  clearSessionApiKey,
  fetchDemos,
  fetchExpressDemos,
  fetchHealth,
  getSessionApiKey,
  isApiKeyRemembered,
  readFileAsAttachedMedia,
  setApiKeyRemembered,
  setSessionApiKey,
} from './api.js';
import { createDecodeController } from './decodeController.js';
import { createExpressController, createInitialExpressState } from './expressController.js';
import { esc, icon } from './icons.js';
import { createInitialLiveState, createLiveController } from './liveController.js';
import { renderTranslationCard } from './renderCard.js';
import { renderExpressView } from './renderExpress.js';
import { renderLiveView } from './renderLive.js';
import { renderSavedView } from './renderSaved.js';
import {
  renderDecodeComposer,
  renderErrorBar,
  renderModeDock,
  renderSettingsModal,
  renderTopBar,
} from './renderViews.js';
import { createInitialSavedState, createSavedController } from './savedController.js';
import { getDefaultLanguage, setDefaultLanguage } from './voiceDictation.js';

// ===== STATE =====
const state = {
  activeMode: 'decode',
  contextPreset: 'everyday',
  thinkingDepth: 'low',
  language: getDefaultLanguage(),
  soundMuted: false,
  calmMode: false,
  darkMode: false,
  settingsOpen: false,
  trainingOpen: false,
  generatingScenarios: false,
  serverKeyActive: false,
  byokDraft: getSessionApiKey(),
  byokRemember: isApiKeyRemembered(),
  hasLocalKey: Boolean(getSessionApiKey()),
  demos: [],
  selectedDemoId: null,
  playingDemoId: null,
  loadingAudioId: null,
  text: '',
  media: null,
  recording: false,
  busy: false,
  card: null,
  cardTab: 'meaning',
  copiedId: null,
  notice: null,
  error: null,
  live: createInitialLiveState(),
  express: createInitialExpressState(),
  saved: createInitialSavedState(),
};

const root = document.getElementById('app');
const liveCtrl = createLiveController({ state, render });
const decodeCtrl = createDecodeController({
  state,
  render,
  onEnsureSoundOn: () => {
    if (state.soundMuted) {
      state.soundMuted = false;
      liveCtrl.syncSoundMuted(false);
    }
  },
});
const expressCtrl = createExpressController({ state, render });
const savedCtrl = createSavedController({
  state,
  render,
  onRehearseScript: (scriptText) => {
    state.express.rehearse.targetScript = scriptText;
    state.express.rehearse.open = true;
    state.activeMode = 'express';
    render();
  },
});

// ===== RENDER =====
function syncDocumentAttributes() {
  document.documentElement.dataset.theme = state.darkMode ? 'dark' : 'light';
  document.documentElement.dataset.calm = state.calmMode ? 'true' : 'false';
}

function render() {
  syncDocumentAttributes();

  const noticeBanner = state.notice
    ? `<div class="status-banner info" role="status">${icon('info', 18)}<span>${esc(state.notice)}</span></div>`
    : '';

  const mainHtml =
    state.activeMode === 'decode'
      ? `
        ${renderDecodeComposer(state)}
        ${noticeBanner}
        ${renderTranslationCard(state.card, {
          activeTab: state.cardTab,
          copiedId: state.copiedId,
          savedKeys: state.saved.savedKeys,
        })}
      `
      : state.activeMode === 'live'
        ? renderLiveView(state)
        : state.activeMode === 'express'
          ? renderExpressView(state)
          : renderSavedView(state);

  root.innerHTML = `
    <div class="app-shell">
      ${renderTopBar(state)}
      <div class="workspace-body">
        ${renderModeDock(state.activeMode)}
        <main class="main-column">${mainHtml}</main>
      </div>
      ${renderErrorBar(state)}
      ${renderSettingsModal(state)}
    </div>`;

  bindInputs();
  expressCtrl.bindInputs(root);
  savedCtrl.bindInputs(root);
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

  if (target.dataset.cardTab) {
    state.cardTab = target.dataset.cardTab;
    render();
    return;
  }

  if (target.dataset.mode) {
    if (state.activeMode === 'decode' && target.dataset.mode !== 'decode') {
      decodeCtrl.stopDictation();
    }
    if (state.activeMode === 'express' && target.dataset.mode !== 'express') {
      expressCtrl.stopExpressDictation();
      void expressCtrl.stopRehearsal();
    }
    if (state.activeMode !== target.dataset.mode) {
      state.notice = null;
      state.error = null;
    }
    state.activeMode = target.dataset.mode;
    render();
    return;
  }

  if (target.dataset.depth) {
    state.thinkingDepth = target.dataset.depth === 'medium' ? 'medium' : 'low';
    savedCtrl.syncSensoryPrefs();
    render();
    return;
  }

  if (target.dataset.lang) {
    state.language = setDefaultLanguage(target.dataset.lang);
    render();
    return;
  }

  if (target.dataset.playDemo) { void decodeCtrl.handlePlayDemo(target.dataset.playDemo); return; }
  if (target.dataset.decodeDemo) { decodeCtrl.handleDecodeDemo(target.dataset.decodeDemo); return; }
  if (liveCtrl.handleAction(target) || expressCtrl.handleAction(target) || savedCtrl.handleAction(target)) return;

  if (target.dataset.copyId) {
    const cid = target.dataset.copyId;
    try {
      await navigator.clipboard.writeText(target.dataset.copyText || '');
      state.copiedId = cid;
      render();
      setTimeout(() => {
        if (state.copiedId === cid) { state.copiedId = null; render(); }
      }, 1500);
    } catch { /* Clipboard blocked in restricted context. */ }
    return;
  }

  switch (target.dataset.action) {
    case 'toggle-depth':
      state.thinkingDepth = state.thinkingDepth === 'low' ? 'medium' : 'low';
      savedCtrl.syncSensoryPrefs();
      render();
      break;
    case 'toggle-sound':
      state.soundMuted = !state.soundMuted;
      if (state.soundMuted) decodeCtrl.stopAudio();
      liveCtrl.syncSoundMuted(state.soundMuted);
      render();
      break;
    case 'toggle-training':
      state.trainingOpen = !state.trainingOpen;
      render();
      break;
    case 'generate-scenarios':
      void decodeCtrl.handleGenerateScenarios();
      break;
    case 'toggle-calm':
      state.calmMode = !state.calmMode;
      savedCtrl.syncSensoryPrefs();
      render();
      break;
    case 'toggle-dark':
      state.darkMode = !state.darkMode;
      savedCtrl.syncSensoryPrefs();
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
      setSessionApiKey(state.byokDraft, { remember: state.byokRemember });
      state.hasLocalKey = Boolean(getSessionApiKey());
      state.settingsOpen = false;
      state.notice = state.hasLocalKey
        ? state.byokRemember
          ? 'API key saved locally on this device (never uploaded to cloud).'
          : 'API key applied for this session only.'
        : 'Personal API key cleared.';
      render();
      fetchHealth().then((h) => { state.serverKeyActive = Boolean(h.apiKeyConfigured); render(); }).catch(() => {});
      break;
    case 'toggle-byok-remember':
      state.byokRemember = !state.byokRemember;
      setApiKeyRemembered(state.byokRemember);
      render();
      break;
    case 'clear-byok':
      clearSessionApiKey();
      state.byokDraft = '';
      state.hasLocalKey = false;
      state.notice = 'Personal API key removed from this device.';
      render();
      fetchHealth().then((h) => { state.serverKeyActive = Boolean(h.apiKeyConfigured); render(); }).catch(() => {});
      break;
    case 'pick-file':
      document.getElementById('clip-file-input')?.click();
      break;
    case 'remove-media':
      state.media = null;
      render();
      break;
    case 'dismiss-error':
      state.error = null;
      render();
      break;
    case 'toggle-record':
      decodeCtrl.handleToggleRecord();
      break;
    case 'submit-decode':
      void decodeCtrl.runDecode({
        quoteText: state.text,
        preset: state.contextPreset,
        demoId: state.selectedDemoId,
        attached: state.media,
      });
      break;
    default:
      break;
  }
});

// ===== BOOTSTRAP =====
render();
fetchHealth().then((h) => {
  state.serverKeyActive = Boolean(h.apiKeyConfigured);
  state.thinkingDepth = h.defaultThinkingLevel || 'low';
  render();
}).catch(() => {});
fetchDemos().then((d) => { state.demos = d.slice(0, 3); render(); }).catch(() => {});
fetchExpressDemos().then((d) => { state.express.demos = d; render(); }).catch(() => {});
void savedCtrl.init();
