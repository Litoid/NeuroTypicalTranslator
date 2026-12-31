// made by alienGraphs | TopBar, ModeDock, DemoStrip, Composer, SettingsModal, and Phase view renderers

import { esc, icon } from './icons.js';

// ===== CONSTANTS =====
const PRESETS = [
  { id: 'work', label: 'Work', iconName: 'work' },
  { id: 'partner', label: 'Partner', iconName: 'partner' },
  { id: 'friends', label: 'Friends', iconName: 'friends' },
  { id: 'everyday', label: 'Everyday', iconName: 'everyday' },
];

const MODES = [
  { id: 'decode', label: 'Decode', iconName: 'decode' },
  { id: 'live', label: 'Live', badge: 'P2', iconName: 'live' },
  { id: 'express', label: 'Express', badge: 'P3', iconName: 'express' },
  { id: 'saved', label: 'Saved', badge: 'P4', iconName: 'saved' },
];

const PHASE_COPY = {
  live: {
    phase: 'Coming in Phase 2',
    title: 'Live Listen (Real-Time Audio + Optional Camera)',
    summary:
      'Streams live conversation audio with silent visual cards on natural pauses, a 1-tap Decode Now trigger, optional Earpiece Whisper, and a 1-tap camera toggle for posture and facial cues.',
    bullets: [
      'Silent visual cards by default to prevent sensory overload',
      '1-tap Camera toggle with visible live consent indicator',
      'Zero raw audio or video stored anywhere',
    ],
    iconName: 'live',
  },
  express: {
    phase: 'Coming in Phase 3',
    title: 'Express & Live Rehearse',
    summary:
      'Turn raw literal thoughts or sensory overwhelm into clear, authentic phrasings with an Attwood Emotional Thermometer — then practice tricky talks out loud in live voice role-play.',
    bullets: [
      '3 authentic phrasings (Warm, Direct Boundary, Buy Time) + how each lands',
      'Emotional Thermometer (1–5) & Double Empathy bridge scripts',
      'Interactive voice rehearsal with calm, concrete feedback',
    ],
    iconName: 'express',
  },
  saved: {
    phase: 'Coming in Phase 4',
    title: 'Saved Social Autopsy & Personal Phrasebook',
    summary:
      'Optional Google Sign-In to save text-only decoded cards, favorite clarifying questions, and sensory preferences across devices.',
    bullets: [
      'Instant no-login use always preserved',
      'Text-only saved cards — never stores recordings',
      'Personal script library for quick reuse',
    ],
    iconName: 'saved',
  },
};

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
            aria-label="Switch reasoning depth"
            title="Switch reasoning depth (Fast Low vs Deep Medium)"
          >
            ${icon('sparkles', 16)}
            <span>${state.thinkingDepth === 'medium' ? 'Deep' : 'Fast'}</span>
          </button>
          <button
            type="button"
            class="icon-btn tactile ${state.calmMode ? 'active' : ''}"
            data-action="toggle-calm"
            aria-pressed="${state.calmMode ? 'true' : 'false'}"
            aria-label="Toggle Calm Low-Stim Mode"
            title="Calm / Low-Stim Mode"
          >
            ${icon('calm', 17)}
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
        ${m.badge ? `<span class="dock-badge">${m.badge}</span>` : ''}
      </button>`,
  ).join('');
  return `<nav class="mode-dock" aria-label="Translator modes">${buttons}</nav>`;
}

// ===== DEMO STRIP =====
export function renderDemoStrip(state) {
  if (!state.demos.length) return '';
  const items = state.demos
    .map((demo) => {
      const playing = state.playingDemoId === demo.id;
      const selected = state.selectedDemoId === demo.id;
      return `
        <div class="demo-item ${selected ? 'selected' : ''}">
          <div class="demo-copy">
            <p class="demo-title">${esc(demo.title)}</p>
            <p class="demo-sub">${esc(demo.subtitle)}</p>
          </div>
          <div class="demo-controls">
            <button
              type="button"
              class="icon-btn tactile ${playing ? 'active' : ''}"
              data-play-demo="${esc(demo.id)}"
              aria-label="${playing ? 'Stop' : 'Play'} ${esc(demo.title)}"
              title="${playing ? 'Stop voice preview' : 'Hear spoken delivery'}"
            >
              ${icon(playing ? 'stop' : 'play', 15)}
            </button>
            <button
              type="button"
              class="icon-btn tactile"
              data-decode-demo="${esc(demo.id)}"
              ${state.busy ? 'disabled' : ''}
              aria-label="Decode ${esc(demo.title)}"
              title="Decode this scenario"
            >
              ${icon('sparkles', 15)}
            </button>
          </div>
        </div>`;
    })
    .join('');

  return `
    <section class="panel" aria-label="Quick demo scenarios">
      <div class="panel-header">
        <h2 class="panel-title">${icon('headphones', 17)}<span>Try a Real-Life Moment</span></h2>
        <span class="meta-pill">1-Tap Audio + Decode</span>
      </div>
      <div class="demo-grid">${items}</div>
    </section>`;
}

// ===== DECODE COMPOSER =====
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
    <section class="panel" aria-label="Decode a message or clip">
      <textarea
        id="decode-text"
        class="composer-textarea"
        placeholder="Paste what someone said or texted, or tap the mic / clip icon to replay audio, video, or a screenshot..."
        aria-label="Message or quote to decode"
      >${esc(state.text)}</textarea>
      <input
        id="decode-note"
        class="composer-note"
        type="text"
        value="${esc(state.userNote)}"
        placeholder="Optional context (e.g., 'said right before leaving' or 'after my PR review')"
        aria-label="Optional context note"
      />
      ${mediaPill}
      <div class="composer-actions">
        <div class="media-toolbar">
          <button
            type="button"
            class="icon-btn tactile ${state.recording ? 'active' : ''}"
            data-action="toggle-record"
            aria-label="${state.recording ? 'Stop voice note recording' : 'Record voice note'}"
          >
            ${icon(state.recording ? 'stop' : 'mic', 17)}
            <span>${state.recording ? 'Stop' : 'Voice'}</span>
          </button>
          <button
            type="button"
            class="icon-btn tactile"
            data-action="pick-file"
            ${state.recording ? 'disabled' : ''}
            aria-label="Upload audio, video, or screenshot"
          >
            ${icon('clip', 17)}
            <span>Clip</span>
          </button>
          <input id="clip-file-input" type="file" accept="audio/*,video/*,image/*" hidden />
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

// ===== PHASE PLACEHOLDER & SETTINGS MODAL =====
export function renderPhasePlaceholder(mode) {
  const info = PHASE_COPY[mode];
  if (!info) return '';
  const bullets = info.bullets.map((b) => `<li style="margin-bottom:4px">${esc(b)}</li>`).join('');
  return `
    <section class="panel" style="display:flex;flex-direction:column;gap:12px">
      <div class="panel-header" style="margin-bottom:0">
        <h2 class="panel-title">${icon(info.iconName, 18)}<span>${esc(info.title)}</span></h2>
        <span class="meta-pill">${esc(info.phase)}</span>
      </div>
      <p style="margin:0;color:var(--text-secondary);font-size:0.94rem">${esc(info.summary)}</p>
      <ul style="margin:0;padding-left:20px;font-size:0.9rem">${bullets}</ul>
      <div>
        <button type="button" class="primary-btn tactile" data-mode="decode">
          ${icon('arrowLeft', 16)}<span>Back to Decode Mode</span>
        </button>
      </div>
    </section>`;
}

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
          <button type="button" class="icon-btn tactile ${state.calmMode ? 'active' : ''}" data-action="toggle-calm">
            ${icon('calm', 16)}<span>${state.calmMode ? 'On' : 'Off'}</span>
          </button>
        </div>
        <div class="setting-row">
          <div>
            <div class="setting-label">Appearance</div>
            <div class="setting-hint">High-legibility light or dark palette.</div>
          </div>
          <button type="button" class="icon-btn tactile" data-action="toggle-dark">
            ${icon(state.darkMode ? 'sun' : 'moon', 16)}<span>${state.darkMode ? 'Light' : 'Dark'}</span>
          </button>
        </div>
        <div class="setting-row">
          <div>
            <div class="setting-label">Reasoning Depth</div>
            <div class="setting-hint">Fast (Low) for instant cards; Deep (Medium) for layered sarcasm.</div>
          </div>
          <div style="display:flex;gap:6px">
            <button type="button" class="icon-btn tactile ${state.thinkingDepth === 'low' ? 'active' : ''}" data-depth="low">Low</button>
            <button type="button" class="icon-btn tactile ${state.thinkingDepth === 'medium' ? 'active' : ''}" data-depth="medium">Med</button>
          </div>
        </div>
        <div class="status-banner info" style="align-items:center">
          ${icon('shield', 18)}
          <span><strong>Zero raw media stored.</strong> Voice notes and clips are decoded in transit and discarded immediately.</span>
        </div>
        <div>
          <label for="byok-input" class="setting-label" style="display:flex;align-items:center;gap:6px;margin-bottom:4px">
            ${icon('key', 15)}<span>Optional Personal API Key (Session Only)</span>
          </label>
          <div class="setting-hint" style="margin-bottom:8px">
            ${state.serverKeyActive ? 'A server key is active. Override only if testing with your own key.' : 'No server key detected yet. Paste a key here (kept only in browser RAM) to decode custom clips.'}
          </div>
          <div style="display:flex;gap:8px">
            <input id="byok-input" type="password" class="composer-note" style="margin-top:0;flex:1" placeholder="AIza..." value="${esc(state.byokDraft)}" />
            <button type="button" class="primary-btn tactile" data-action="save-byok">Apply</button>
          </div>
        </div>
      </div>
    </div>`;
}
