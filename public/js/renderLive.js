// made by alienGraphs | Gemini Live-style voice & camera companion UI renderer

import { esc, icon } from './icons.js';
import { renderTranslationCard } from './renderCard.js';

// ===== STATUS COPY =====
function getLiveStatusCopy(live, soundMuted) {
  if (live.status === 'connecting') return { title: 'Connecting...', sub: 'Opening Gemini Live voice stream' };
  if (live.status === 'reconnecting') return { title: 'Reconnecting...', sub: 'Keeping your session alive' };
  if (live.active && live.muted) return { title: 'Mic muted', sub: 'Tap the microphone to talk again' };
  if (live.status === 'decoding') {
    return {
      title: soundMuted ? 'Decoding...' : 'Replying...',
      sub: soundMuted ? 'Sound is muted — showing visual card' : 'Gemini Live is responding',
    };
  }
  if (live.active) {
    return {
      title: 'Listening...',
      sub: soundMuted ? 'Speak naturally · visual cards only (sound muted)' : 'Speak naturally — Gemini will listen and reply',
    };
  }
  return {
    title: 'Gemini Live Companion',
    sub: 'Tap the mic to talk about what happened, or share your camera for visual cues.',
  };
}

// ===== CONSENT INDICATOR =====
function renderConsentStrip(live) {
  if (!live.active && !live.cameraOn) return '';
  const label = live.cameraOn ? 'LIVE MIC + CAMERA ACTIVE' : 'LIVE MIC ACTIVE';
  return `
    <div class="live-consent-banner" role="status" aria-live="polite">
      <span class="live-rec-dot" aria-hidden="true"></span>
      <div class="live-consent-copy">
        <strong>${label}</strong>
        <span>Ephemeral session (<code>store: false</code>) — nothing is recorded or stored.</span>
      </div>
    </div>`;
}

// ===== CAMERA PREVIEW =====
function renderCameraPreview(live) {
  if (!live.cameraOn) return '';
  return `
    <div class="live-camera-box">
      <video id="live-camera-preview" class="live-camera-video" autoplay muted playsinline></video>
      <div class="live-camera-caption">
        ${icon('camera', 14)}
        <span>Camera On · Visual cues active</span>
      </div>
    </div>`;
}

// ===== LIVE TRANSCRIPT =====
function renderTranscript(live) {
  if (!live.transcriptLines.length) return '';
  const rows = live.transcriptLines
    .slice(-4)
    .map((line) => {
      const isModel = line.source === 'model';
      return `
        <div class="live-turn ${isModel ? 'model' : 'user'} ${line.isFinal ? '' : 'interim'}">
          <span class="live-turn-who">${isModel ? 'Gemini' : 'You'}</span>
          <p class="live-turn-text">${esc(line.text)}</p>
        </div>`;
    })
    .join('');

  return `<div class="live-transcript-feed" aria-live="polite">${rows}</div>`;
}

// ===== CARD HISTORY SWITCHER =====
function renderCardHistory(live) {
  if (live.cards.length <= 1) return '';
  const pills = live.cards
    .map((card, idx) => {
      const selected = idx === live.selectedCardIdx;
      const num = live.cards.length - idx;
      return `
        <button
          type="button"
          class="live-history-pill tactile ${selected ? 'active' : ''}"
          data-live-card-idx="${idx}"
          aria-pressed="${selected ? 'true' : 'false'}"
        >
          #${num} · ${esc(card.summaryHeadline.slice(0, 26))}${card.summaryHeadline.length > 26 ? '…' : ''}
        </button>`;
    })
    .join('');

  return `<div class="live-history-row" aria-label="Live session cards">${pills}</div>`;
}

// ===== MAIN LIVE VIEW =====
export function renderLiveView(state) {
  const live = state.live;
  const copy = getLiveStatusCopy(live, state.soundMuted);
  const activeCard = live.cards[live.selectedCardIdx] || null;
  const isConnecting = live.status === 'connecting' || live.status === 'reconnecting';
  const orbState = isConnecting
    ? 'connecting'
    : live.active && live.muted
      ? 'muted'
      : live.status === 'decoding'
        ? 'speaking'
        : live.active
          ? 'listening'
          : 'idle';

  const errorBanner = state.error
    ? `<div class="status-banner error" role="alert">${icon('alert', 18)}<span>${esc(state.error)}</span></div>`
    : '';

  return `
    ${renderConsentStrip(live)}
    <section class="panel live-stage" aria-label="Gemini Live voice companion">
      <div class="live-orb-wrap">
        <div class="live-orb ${orbState}" aria-hidden="true">
          ${isConnecting ? icon('loader', 30, 'spin') : icon(live.active && live.muted ? 'micOff' : 'live', 30)}
        </div>
        <h2 class="live-stage-title">${esc(copy.title)}</h2>
        <p class="live-stage-sub">${esc(copy.sub)}</p>
      </div>

      ${renderCameraPreview(live)}
      ${renderTranscript(live)}

      <div class="live-dock-controls" role="group" aria-label="Live controls">
        <button
          type="button"
          class="live-circle-btn tactile ${live.cameraOn ? 'active' : ''}"
          data-action="live-toggle-camera"
          aria-pressed="${live.cameraOn ? 'true' : 'false'}"
          aria-label="${live.cameraOn ? 'Turn camera off' : 'Turn camera on'}"
          title="${live.cameraOn ? 'Camera On' : 'Camera Off'}"
        >
          ${icon(live.cameraOn ? 'camera' : 'cameraOff', 22)}
          <span>${live.cameraOn ? 'Cam On' : 'Camera'}</span>
        </button>

        <button
          type="button"
          class="live-mic-circle tactile ${live.active ? (live.muted ? 'muted' : 'listening') : ''}"
          data-action="live-mic-btn"
          ${isConnecting ? 'disabled' : ''}
          aria-pressed="${live.active && !live.muted ? 'true' : 'false'}"
          aria-label="${!live.active ? 'Start Live conversation' : live.muted ? 'Unmute microphone' : 'Mute microphone'}"
          title="${!live.active ? 'Tap to start Live' : live.muted ? 'Mic Muted (tap to unmute)' : 'Mic Live (tap to mute)'}"
        >
          ${isConnecting ? icon('loader', 28, 'spin') : icon(live.active && live.muted ? 'micOff' : 'mic', 28)}
          <span>${!live.active ? 'Start' : live.muted ? 'Muted' : 'Mic On'}</span>
        </button>

        ${
          live.active || isConnecting
            ? `
          <button
            type="button"
            class="live-circle-btn danger tactile"
            data-action="live-stop-session"
            aria-label="End Live session"
            title="End Live session"
          >
            ${icon('x', 22)}
            <span>End</span>
          </button>`
            : `
          <button
            type="button"
            class="live-circle-btn tactile"
            data-action="live-preview-sample"
            aria-label="Preview sample card"
            title="Preview a sample live card"
          >
            ${icon('eye', 20)}
            <span>Preview</span>
          </button>`
        }
      </div>
    </section>

    ${errorBanner}
    ${renderCardHistory(live)}
    ${renderTranslationCard(activeCard, {
      activeTab: state.cardTab,
      copiedId: state.copiedId,
      savedKeys: state.saved.savedKeys,
    })}
  `;
}
