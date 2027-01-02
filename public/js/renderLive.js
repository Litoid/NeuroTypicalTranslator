// made by alienGraphs | Interpreter Companion Live UI (no-scroll viewport, flip camera, captions with [sound cues])

import { esc, icon } from './icons.js';
import { renderTranslationCard } from './renderCard.js';

// ===== STATUS COPY =====
function getLiveStatusCopy(live, soundMuted) {
  if (live.retryHint) return { label: live.retryHint, stateKey: 'connecting', iconName: 'loader' };
  if (live.status === 'connecting') return { label: 'Connecting', stateKey: 'connecting', iconName: 'loader' };
  if (live.status === 'reconnecting') return { label: 'Reconnecting', stateKey: 'connecting', iconName: 'loader' };
  if (live.active && live.muted) return { label: 'Muted', stateKey: 'muted', iconName: 'micOff' };
  if (live.status === 'decoding') {
    return {
      label: soundMuted ? 'Decoding' : 'Speaking',
      stateKey: 'speaking',
      iconName: 'sparkles',
    };
  }
  if (live.active) {
    return {
      label: soundMuted ? 'Silent Live' : 'Listening',
      stateKey: 'listening',
      iconName: 'live',
    };
  }
  return {
    label: 'Ready',
    stateKey: 'idle',
    iconName: 'mic',
  };
}

// ===== FORMAT CAPTION TEXT WITH [SOUND CUES] =====
function formatCaptionHtml(text) {
  const escaped = esc(text);
  return escaped.replace(/\[([^\]]+)\]/g, '<span class="caption-cue">[$1]</span>');
}

// ===== LIVE CAPTIONS BAR (ABOVE CONTROLS, NEVER OVERLAPPING) =====
function renderCaptionsBox(live) {
  if (!live.transcriptLines.length) {
    if (live.cameraOn) {
      return `
        <div class="live-captions-bar empty" aria-live="polite">
          <span class="caption-cue">${
            live.facingMode === 'user'
              ? '[Front camera — practice facial expressions or tap mic]'
              : '[Back camera — captions &amp; ambient cues appear here]'
          }</span>
        </div>`;
    }
    return `
      <p class="live-stage-empty">
        ${
          live.active
            ? live.muted
              ? 'Mic muted — tap the mic below to resume.'
              : 'Speak in English, Spanish, or both — captions appear here.'
            : 'Tap Start to talk, or tap Camera to share visual cues.'
        }
      </p>`;
  }

  const rows = live.transcriptLines
    .slice(-2)
    .map((line) => {
      const isModel = line.source === 'model';
      return `
        <div class="live-caption-line ${isModel ? 'model' : 'user'} ${line.isFinal ? '' : 'interim'}">
          <span class="live-caption-who">${isModel ? 'Companion' : 'You'}</span>
          <p class="live-caption-text">${formatCaptionHtml(line.text)}</p>
        </div>`;
    })
    .join('');

  return `<div class="live-captions-bar" aria-live="polite">${rows}</div>`;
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
  const isFront = live.facingMode === 'user';

  return `
    <section class="panel live-shell" aria-label="Interpreter Companion">
      <div class="live-top-header">
        <h2 class="live-stage-title">Interpreter Companion</h2>
        <div
          class="live-state-pill ${status.stateKey}"
          aria-label="Current status: ${esc(status.label)}"
          title="${esc(status.label)}"
        >
          ${icon(status.iconName, 15, isConnecting ? 'spin' : '')}
          <span>${esc(status.label)}</span>
        </div>
      </div>

      <hr class="live-divider" />

      <div class="live-viewport ${live.cameraOn ? 'camera-active' : ''}">
        ${
          live.cameraOn
            ? `
              <video id="live-camera-preview" class="live-camera-bg ${isFront ? 'front-facing' : ''}" autoplay muted playsinline></video>
              <div class="live-camera-scrim" aria-hidden="true"></div>
              <button
                type="button"
                class="live-flip-corner tactile ${live.cameraBusy ? 'btn-processing' : ''}"
                data-action="live-flip-camera"
                ${live.cameraBusy ? 'disabled' : ''}
                aria-label="Switch between front and back camera"
                title="Switch front / back camera"
              >
                ${live.cameraBusy ? icon('loader', 16, 'spin') : icon('switchCamera', 16)}
                <span>${isFront ? 'Front' : 'Back'}</span>
              </button>`
            : ''
        }

        <div class="live-viewport-content">
          ${renderCaptionsBox(live)}
        </div>

        <div class="live-dock-controls" role="group" aria-label="Live controls">
          <button
            type="button"
            class="live-circle-btn tactile ${live.cameraOn ? 'active' : ''} ${live.cameraBusy ? 'btn-processing' : ''}"
            data-action="live-toggle-camera"
            ${live.cameraBusy ? 'disabled' : ''}
            aria-pressed="${live.cameraOn ? 'true' : 'false'}"
            aria-label="${live.cameraOn ? 'Turn camera off' : 'Turn camera on'}"
            title="${live.cameraOn ? 'Camera On' : 'Camera Off'}"
          >
            ${live.cameraBusy ? icon('loader', 20, 'spin') : icon(live.cameraOn ? 'camera' : 'cameraOff', 20)}
            <span>${live.cameraOn ? 'Cam On' : 'Camera'}</span>
          </button>

          <button
            type="button"
            class="live-mic-circle tactile ${live.active ? (live.muted ? 'muted' : 'listening') : ''} ${isConnecting ? 'btn-processing' : ''}"
            data-action="live-mic-btn"
            ${isConnecting ? 'disabled' : ''}
            aria-pressed="${live.active && !live.muted ? 'true' : 'false'}"
            aria-label="${!live.active ? 'Start Interpreter Companion' : live.muted ? 'Unmute microphone' : 'Mute microphone'}"
            title="${!live.active ? 'Tap to start' : live.muted ? 'Mic Muted (tap to unmute)' : 'Mic On (tap to mute)'}"
          >
            ${isConnecting ? icon('loader', 24, 'spin') : icon(live.active && live.muted ? 'micOff' : 'mic', 24)}
            <span>${isConnecting ? 'Wait...' : !live.active ? 'Start' : live.muted ? 'Muted' : 'Mic On'}</span>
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
              ${icon('x', 20)}
              <span>End</span>
            </button>`
              : `
            <button
              type="button"
              class="live-circle-btn tactile ${live.cameraBusy ? 'btn-processing' : ''}"
              data-action="live-flip-camera"
              ${live.cameraBusy ? 'disabled' : ''}
              aria-label="Switch front or back camera"
              title="Switch front / back camera"
            >
              ${live.cameraBusy ? icon('loader', 19, 'spin') : icon('switchCamera', 19)}
              <span>${isFront ? 'Back' : 'Front'}</span>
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
