// made by alienGraphs | TopBar, ModeDock, TrainingDrawer, Natural Composer, and SettingsModal renderers

import { esc, icon } from './icons.js';

// ===== CONSTANTS =====
const PRESETS = [
  { id: 'everyday', label: 'Everyday', iconName: 'everyday' },
  { id: 'partner', label: 'Partner', iconName: 'partner' },
  { id: 'friends', label: 'Family', iconName: 'friends' },
  { id: 'work', label: 'Work', iconName: 'work' },
];

const MODES = [
  { id: 'decode', label: 'Decode', iconName: 'decode' },
  { id: 'live', label: 'Live', iconName: 'live' },
  { id: 'express', label: 'Express', iconName: 'express' },
  { id: 'saved', label: 'Saved', iconName: 'saved' },
];

// ===== HELPERS =====
function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// ===== TOP BAR =====
export function renderTopBar(state) {
  const presetsHtml = PRESETS.map(
    (p) => `
      <button
        type="button"
        class="preset-pill tactile ${state.contextPreset === p.id ? 'active' : ''}"
        data-preset="${p.id}"
        aria-pressed="${state.contextPreset === p.id ? 'true' : 'false'}"
      >
        ${icon(p.iconName, 15)}
        <span>${p.label}</span>
      </button>`,
  ).join('');

  const soundOn = !state.soundMuted;

  return `
    <header class="top-bar">
      <div class="top-bar-row">
        <div class="brand-mark">
          <div class="brand-icon">${icon('brand', 19)}</div>
          <h1 class="brand-title">NeuroTypicalTranslator</h1>
        </div>
        <div class="top-actions">
          <button
            type="button"
            class="icon-btn tactile ${state.thinkingDepth === 'medium' ? 'active' : ''}"
            data-action="toggle-depth"
            aria-label="Reasoning depth: ${state.thinkingDepth === 'medium' ? 'Deep' : 'Fast'}"
            title="Switch reasoning depth (Fast vs Deep)"
          >
            ${icon('sparkles', 16)}
            <span>${state.thinkingDepth === 'medium' ? 'Deep' : 'Fast'}</span>
          </button>
          <button
            type="button"
            class="icon-btn tactile ${soundOn ? 'active' : ''}"
            data-action="toggle-sound"
            aria-pressed="${soundOn ? 'true' : 'false'}"
            aria-label="${soundOn ? 'Sound On — tap to mute' : 'Muted — tap to turn sound on'}"
            title="${soundOn ? 'Sound On (tap to mute)' : 'Muted (tap to enable sound)'}"
          >
            ${icon(soundOn ? 'volume' : 'volumeOff', 17)}
          </button>
          <button
            type="button"
            class="icon-btn tactile"
            data-action="open-settings"
            aria-label="Open settings"
            title="Settings and Privacy"
          >
            ${icon('settings', 17)}
          </button>
        </div>
      </div>
      <nav class="context-row" aria-label="Conversation context">${presetsHtml}</nav>
    </header>`;
}

// ===== MODE DOCK =====
export function renderModeDock(activeMode) {
  const buttons = MODES.map(
    (m) => `
      <button
        type="button"
        class="dock-btn tactile ${activeMode === m.id ? 'active' : ''}"
        data-mode="${m.id}"
        aria-current="${activeMode === m.id ? 'page' : 'false'}"
      >
        ${icon(m.iconName, 20)}
        <span>${m.label}</span>
      </button>`,
  ).join('');
  return `<nav class="mode-dock" aria-label="Translator modes">${buttons}</nav>`;
}

// ===== TRAINING SCENARIOS DRAWER (3 CARDS + AI RANDOMIZE) =====
export function renderTrainingDrawer(state) {
  if (!state.trainingOpen) return '';
  const visibleDemos = state.demos.slice(0, 3);
  const items = visibleDemos
    .map((demo) => {
      const playing = state.playingDemoId === demo.id;
      const loadingAudio = state.loadingAudioId === demo.id;
      const selected = state.selectedDemoId === demo.id;
      return `
        <div class="demo-item ${selected ? 'selected' : ''}">
          <div class="demo-copy">
            <p class="demo-title">${esc(demo.title)}</p>
            <p class="demo-sub">${esc(demo.subtitle)}</p>
            <p class="demo-quote">“${esc(demo.quote)}”</p>
          </div>
          <div class="demo-controls">
            <button
              type="button"
              class="icon-btn tactile ${playing ? 'active' : ''}"
              data-play-demo="${esc(demo.id)}"
              ${loadingAudio ? 'disabled' : ''}
              aria-label="${playing ? 'Stop voice preview' : `Hear ${esc(demo.title)}`}"
              title="${playing ? 'Stop voice preview' : 'Hear realistic emotional delivery'}"
            >
              ${loadingAudio ? icon('loader', 15, 'spin') : icon(playing ? 'stop' : 'play', 15)}
            </button>
            <button
              type="button"
              class="primary-btn tactile demo-use-btn"
              data-decode-demo="${esc(demo.id)}"
              ${state.busy ? 'disabled' : ''}
              aria-label="Practice and decode ${esc(demo.title)}"
              title="Fill scene and decode"
            >
              ${icon('sparkles', 14)}
              <span>Try</span>
            </button>
          </div>
        </div>`;
    })
    .join('');

  return `
    <section class="training-drawer" aria-label="Practice scenarios drawer">
      <div class="training-drawer-head">
        <div class="training-head-copy">
          <h3 class="panel-title">${icon('bookOpen', 16)}<span>Practice Scenarios</span></h3>
          <p class="training-hint">Hear realistic tone &amp; practice reading everyday social cues.</p>
        </div>
        <button
          type="button"
          class="icon-btn tactile ${state.generatingScenarios ? 'active' : ''}"
          data-action="generate-scenarios"
          ${state.generatingScenarios ? 'disabled' : ''}
          aria-label="Generate 3 new AI practice situations"
        >
          ${state.generatingScenarios ? icon('loader', 15, 'spin') : icon('shuffle', 15)}
          <span>${state.generatingScenarios ? 'Rolling...' : 'New 3'}</span>
        </button>
      </div>
      <div class="demo-grid">${items || '<p class="training-hint">Loading scenarios...</p>'}</div>
    </section>`;
}

// ===== NATURAL SCENE COMPOSER =====
export function renderDecodeComposer(state) {
  const canDecode =
    !state.busy && !state.recording && (state.text.trim().length > 0 || state.media !== null);
  const mediaPill = state.media
    ? `
      <div class="media-pill">
        <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">
          ${esc(state.media.fileName)} (${formatBytes(state.media.sizeBytes)})
        </span>
        <button
          type="button"
          class="icon-btn tactile"
          style="min-width:34px;min-height:34px;padding:0"
          data-action="remove-media"
          aria-label="Remove attached clip"
        >
          ${icon('x', 15)}
        </button>
      </div>`
    : '';

  return `
    <section class="panel composer-panel" aria-label="Describe what happened">
      <div class="composer-top-row">
        <label for="decode-text" class="composer-label">What happened?</label>
        <button
          type="button"
          class="icon-btn tactile training-toggle-btn ${state.trainingOpen ? 'active' : ''}"
          data-action="toggle-training"
          aria-expanded="${state.trainingOpen ? 'true' : 'false'}"
        >
          ${icon('shuffle', 15)}
          <span>Practice</span>
          ${icon(state.trainingOpen ? 'chevUp' : 'chevDown', 15)}
        </button>
      </div>
      ${renderTrainingDrawer(state)}
      <textarea
        id="decode-text"
        class="composer-textarea"
        placeholder="Tell me naturally what happened — e.g., &ldquo;Yesterday after our meeting my manager glanced at their watch and said: interesting approach, let's circle back.&rdquo; Or attach audio, video, or a screenshot..."
        aria-label="Describe the conversation or paste what was said"
      >${esc(state.text)}</textarea>
      ${mediaPill}
      <div class="composer-actions">
        <div class="media-toolbar">
          <button
            type="button"
            class="icon-btn tactile ${state.recording ? 'active' : ''}"
            data-action="toggle-record"
            aria-pressed="${state.recording ? 'true' : 'false'}"
            aria-label="${state.recording ? 'Stop voice dictation' : 'Dictate with microphone'}"
          >
            ${icon(state.recording ? 'stop' : 'mic', 17)}
            <span>${state.recording ? 'Listening...' : 'Voice'}</span>
          </button>
          <button
            type="button"
            class="icon-btn tactile"
            data-action="pick-file"
            ${state.recording ? 'disabled' : ''}
            aria-label="Open gallery for video or screenshot"
          >
            ${icon('clip', 17)}
            <span>Gallery</span>
          </button>
          <input id="clip-file-input" type="file" accept="image/*,video/*" hidden />
        </div>
        <button
          type="button"
          class="primary-btn tactile"
          data-action="submit-decode"
          ${canDecode ? '' : 'disabled'}
        >
          ${state.busy ? `${icon('loader', 17, 'spin')}<span>Decoding...</span>` : `<span>Decode</span>${icon('arrowRight', 17)}`}
        </button>
      </div>
    </section>`;
}

// ===== THIN BOTTOM ERROR BAR =====
export function renderErrorBar(state) {
  if (!state.error) return '';
  const copied = state.copiedId === 'error-log';
  return `
    <div class="error-log-bar" role="alert">
      <div class="error-log-msg">
        ${icon('alert', 15)}
        <span>${esc(state.error)}</span>
      </div>
      <div class="error-log-actions">
        <button
          type="button"
          class="error-log-btn tactile"
          data-copy-id="error-log"
          data-copy-text="${esc(state.error)}"
          aria-label="Copy error log"
          title="Copy error log"
        >
          ${icon(copied ? 'check' : 'copy', 13)}
          <span>${copied ? 'Copied' : 'Copy'}</span>
        </button>
        <button
          type="button"
          class="error-log-btn tactile"
          data-action="dismiss-error"
          aria-label="Dismiss error"
        >
          ${icon('x', 13)}
        </button>
      </div>
    </div>`;
}

// ===== SETTINGS MODAL =====
export function renderSettingsModal(state) {
  if (!state.settingsOpen) return '';
  return `
    <div class="modal-backdrop" data-action="close-settings-backdrop" role="dialog" aria-modal="true" aria-label="Settings and privacy">
      <div class="modal-card">
        <div class="panel-header" style="margin-bottom:0">
          <h2 class="panel-title">Sensory &amp; Privacy Settings</h2>
          <button type="button" class="icon-btn tactile" data-action="close-settings" aria-label="Close settings">
            ${icon('x', 17)}
          </button>
        </div>
        <div class="setting-row">
          <div>
            <div class="setting-label">Calm / Low-Stim Mode</div>
            <div class="setting-hint">Removes motion and shadows for quiet focus.</div>
          </div>
          <button
            type="button"
            class="icon-btn tactile ${state.calmMode ? 'active' : ''}"
            data-action="toggle-calm"
            aria-pressed="${state.calmMode ? 'true' : 'false'}"
          >
            ${icon('calm', 16)}<span>${state.calmMode ? 'On' : 'Off'}</span>
          </button>
        </div>
        <div class="setting-row">
          <div>
            <div class="setting-label">Appearance</div>
            <div class="setting-hint">Shows active theme — tap to switch.</div>
          </div>
          <button
            type="button"
            class="icon-btn tactile active"
            data-action="toggle-dark"
            aria-label="Current theme is ${state.darkMode ? 'Dark' : 'Light'}, tap to switch"
          >
            ${icon(state.darkMode ? 'moon' : 'sun', 16)}<span>${state.darkMode ? 'Dark' : 'Light'}</span>
          </button>
        </div>
        <div class="setting-row">
          <div>
            <div class="setting-label">Default Language</div>
            <div class="setting-hint">Voice dictation auto-swaps between English &amp; Spanish.</div>
          </div>
          <div style="display:flex;gap:6px">
            <button type="button" class="icon-btn tactile ${state.language === 'en-US' ? 'active' : ''}" data-lang="en-US">EN</button>
            <button type="button" class="icon-btn tactile ${state.language === 'es-ES' ? 'active' : ''}" data-lang="es-ES">ES</button>
          </div>
        </div>
        <div class="setting-row">
          <div>
            <div class="setting-label">Reasoning Depth</div>
            <div class="setting-hint">Fast for instant cards; Deep for layered sarcasm.</div>
          </div>
          <div style="display:flex;gap:6px">
            <button type="button" class="icon-btn tactile ${state.thinkingDepth === 'low' ? 'active' : ''}" data-depth="low">Fast</button>
            <button type="button" class="icon-btn tactile ${state.thinkingDepth === 'medium' ? 'active' : ''}" data-depth="medium">Deep</button>
          </div>
        </div>
        <div>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:4px">
            <label for="byok-input" class="setting-label" style="display:flex;align-items:center;gap:6px">
              ${icon('key', 15)}<span>Personal Gemini API Key</span>
            </label>
            ${
              state.hasLocalKey
                ? `<span class="meta-pill">${state.byokRemember ? 'Saved on device' : 'Session only'}</span>`
                : ''
            }
          </div>
          <div style="display:flex;gap:8px;margin-top:6px">
            <input id="byok-input" type="password" class="composer-note" style="margin-top:0;flex:1" placeholder="Paste your private API key here" value="${esc(state.byokDraft)}" />
            <button type="button" class="primary-btn tactile" data-action="save-byok">Save</button>
          </div>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:8px">
            <button
              type="button"
              class="icon-btn tactile ${state.byokRemember ? 'active' : ''}"
              style="min-height:36px;font-size:0.8rem"
              data-action="toggle-byok-remember"
              aria-pressed="${state.byokRemember ? 'true' : 'false'}"
            >
              ${icon(state.byokRemember ? 'check' : 'shield', 14)}
              <span>${state.byokRemember ? 'Remember on reload: On' : 'Remember on reload: Off'}</span>
            </button>
            ${
              state.hasLocalKey
                ? `<button type="button" class="icon-btn tactile" style="min-height:36px;font-size:0.8rem" data-action="clear-byok">${icon('trash', 14)}<span>Clear</span></button>`
                : ''
            }
          </div>
          <div class="security-badges" aria-label="API key privacy guarantees">
            <span class="sec-badge">${icon('lock', 12)}<span>Local Only</span></span>
            <span class="sec-badge">${icon('shield', 12)}<span>Private</span></span>
            <span class="sec-badge">${icon('eye', 12)}<span>No Cloud</span></span>
          </div>
        </div>
      </div>
    </div>`;
}
