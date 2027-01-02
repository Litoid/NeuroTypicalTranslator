// made by alienGraphs | Interpreter Companion Live UI (top header + state badge, camera-overlay stage, fixed bottom controls)

import { esc, icon } from './icons.js';
import { renderTranslationCard } from './renderCard.js';

// ===== STATUS COPY =====
function getLiveStatusCopy(live, soundMuted) {
  if (live.status === 'connecting') return { label: 'Connecting...', stateKey: 'connecting', iconName: 'loader' };
  if (live.status === 'reconnecting') return { label: 'Reconnecting...', stateKey: 'connecting', iconName: 'loader' };
  if (live.active && live.muted) return { label: 'Mic muted', stateKey: 'muted', iconName: 'micOff' };
  if (live.status === 'decoding') {
    return {
      label: soundMuted ? 'Decoding...' : 'Replying...',
      stateKey: 'speaking',
      iconName: 'sparkles',
    };
  }
  if (live.active) {
    return {
      label: soundMuted ? 'Listening (silent)' : 'Listening...',
      stateKey: 'listening',
      iconName: 'live',
    };
  }
  return {
    label: 'Ready — tap mic to start',
    stateKey: 'idle',
    iconName: 'mic',
  };
}

// ===== LIVE TRANSCRIPT =====
function renderTranscript(live) {
  if (!live.transcriptLines.length) {
    if (live.cameraOn) return '';
    return `
      <p class="live-stage-empty">
        ${
          live.active
            ? live.muted
              ? 'Microphone is muted. Tap the mic button below to resume.'
              : 'Speak naturally — Interpreter Companion listens and replies calmly.'
            : 'Tap the microphone below to talk, or tap Camera to share visual cues.'
        }
      </p>`;
  }

  const rows = live.transcriptLines
    .slice(-4)
    .map((line) => {
      const isModel = line.source === 'model';
      return `
        <div class="live-turn ${isModel ? 'model' : 'user'} ${line.isFinal ? '' : 'interim'}">
          <span class="live-turn-who">${isModel ? 'Companion' : 'You'}</span>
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
  const status = getLiveStatusCopy(live, state.soundMuted);
  const activeCard = live.cards[live.selectedCardIdx] || null;
  const isConnecting = live.status === 'connecting' || live.status === 'reconnecting';

  return `
    <section class="panel live-shell" aria-label="Interpreter Companion">
      <div class="live-top-header">
        <div class="live-title-group">
          <h2 class="live-stage-title">Interpreter Companion</h2>
          <p class="live-stage-sub">${esc(status.label)}</p>
        </div>
        <div
          class="live-state-badge ${status.stateKey}"
          aria-label="Current status: ${esc(status.label)}"
          title="${esc(status.label)}"
        >
          ${icon(status.iconName, 19, isConnecting ? 'spin' : '')}
        </div>
      </div>

      <hr class="live-divider" />

      <div class="live-viewport ${live.cameraOn ? 'camera-active' : ''}">
        ${
          live.cameraOn
            ? '<video id="live-camera-preview" class="live-camera-bg" autoplay muted playsinline></video><div class="live-camera-scrim" aria-hidden="true"></div>'
            : ''
        }

        <div class="live-viewport-content">
          ${renderTranscript(live)}
        </div>

        <div class="live-dock-controls" role="group" aria-label="Live controls">
          <button
            type="button"
            class="live-circle-btn tactile ${live.cameraOn ? 'active' : ''}"
            data-action="live-toggle-camera"
            aria-pressed="${live.cameraOn ? 'true' : 'false'}"
            aria-label="${live.cameraOn ? 'Turn camera off' : 'Turn camera on'}"
            title="${live.cameraOn ? 'Camera On' : 'Camera Off'}"
          >
            ${icon(live.cameraOn ? 'camera' : 'cameraOff', 21)}
            <span>${live.cameraOn ? 'Cam On' : 'Camera'}</span>
          </button>

          <button
            type="button"
            class="live-mic-circle tactile ${live.active ? (live.muted ? 'muted' : 'listening') : ''}"
            data-action="live-mic-btn"
            ${isConnecting ? 'disabled' : ''}
            aria-pressed="${live.active && !live.muted ? 'true' : 'false'}"
            aria-label="${!live.active ? 'Start Interpreter Companion' : live.muted ? 'Unmute microphone' : 'Mute microphone'}"
            title="${!live.active ? 'Tap to start' : live.muted ? 'Mic Muted (tap to unmute)' : 'Mic On (tap to mute)'}"
          >
            ${isConnecting ? icon('loader', 26, 'spin') : icon(live.active && live.muted ? 'micOff' : 'mic', 26)}
            <span>${!live.active ? 'Start' : live.muted ? 'Muted' : 'Mic On'}</span>
          </button>

          ${
            live.active || isConnecting
              ? `
            <button
              type="button"
              class="live-circle-btn danger tactile"
              data-action="live-stop-session"
              aria-label="End live session"
              title="End live session"
            >
              ${icon('x', 21)}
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
      </div>
    </section>

    ${renderCardHistory(live)}
    ${renderTranslationCard(activeCard, {
      activeTab: state.cardTab,
      copiedId: state.copiedId,
      savedKeys: state.saved.savedKeys,
    })}
  `;
}
