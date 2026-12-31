// made by alienGraphs | Live Listen mode UI renderer (consent banner, controls, camera cues, cards)

import { esc, icon } from './icons.js';
import { renderTranslationCard } from './renderCard.js';

// ===== STATUS LABELS =====
const STATUS_COPY = Object.freeze({
  idle: { label: 'Ready to listen', pill: 'Silent Visual Default' },
  connecting: { label: 'Connecting to Gemini Live...', pill: 'Handshaking WebRTC' },
  listening: { label: 'Listening for pauses', pill: 'Auto + 1-Tap Decode' },
  decoding: { label: 'Translating subtext...', pill: 'Generating Card' },
  reconnecting: { label: 'Reconnecting stream...', pill: 'Keeping Session' },
  disconnected: { label: 'Session paused', pill: 'Tap Start to Resume' },
  error: { label: 'Connection paused', pill: 'Retry Ready' },
});

// ===== CONSENT BANNER =====
function renderConsentBanner(live) {
  const active = live.active || live.cameraOn;
  if (!active) {
    return `
      <div class="live-privacy-note" role="note">
        ${icon('shield', 16)}
        <span>
          <strong>Consent &amp; Zero Storage:</strong> Live audio &amp; optional 1 FPS camera cues stream ephemerally (<code>store: false</code>) and are never saved.
        </span>
      </div>`;
  }

  const channelSummary = live.cameraOn
    ? 'LIVE MIC + CAMERA CUES (1 FPS)'
    : 'LIVE MIC ACTIVE';

  return `
    <div class="live-consent-banner" role="status" aria-live="polite">
      <span class="live-rec-dot" aria-hidden="true"></span>
      <div class="live-consent-copy">
        <strong>${channelSummary}</strong>
        <span>Visible indicator — inform nearby speakers. Nothing is recorded or stored.</span>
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
        <span>Visual Cues On · 640×360 · ≤1 FPS</span>
      </div>
    </div>`;
}

// ===== TRANSCRIPT STRIP =====
function renderTranscriptStrip(live) {
  if (!live.active && !live.transcriptLines.length) return '';
  const latestLines = live.transcriptLines.slice(-3);
  const content =
    latestLines.length > 0
      ? latestLines
          .map(
            (line) =>
              `<p class="live-transcript-line ${line.isFinal ? '' : 'interim'}">${esc(line.text)}</p>`,
          )
          .join('')
      : `<p class="live-transcript-line interim">${
          live.muted
            ? 'Microphone muted — tap Unmute to resume listening.'
            : 'Hearing ambient speech... cards appear on speaker pauses or when you tap Decode Now.'
        }</p>`;

  return `
    <div class="live-transcript-strip" aria-live="polite">
      <div class="live-transcript-label">
        ${icon('activity', 14)}
        <span>Live Transcript</span>
      </div>
      <div class="live-transcript-lines">${content}</div>
    </div>`;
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
  const info = STATUS_COPY[live.status] || STATUS_COPY.idle;
  const activeCard = live.cards[live.selectedCardIdx] || null;
  const isConnecting = live.status === 'connecting' || live.status === 'reconnecting';

  const errorBanner = state.error
    ? `<div class="status-banner error" role="alert">${icon('alert', 18)}<span>${esc(state.error)}</span></div>`
    : '';
  const noticeBanner = state.notice
    ? `<div class="status-banner info" role="status">${icon('info', 18)}<span>${esc(state.notice)}</span></div>`
    : '';

  return `
    ${renderConsentBanner(live)}
    <section class="panel live-deck" aria-label="Live Listen controls">
      <div class="panel-header" style="margin-bottom:0">
        <h2 class="panel-title">
          ${icon('live', 18)}
          <span>Live Listen</span>
        </h2>
        <span class="meta-pill live-status-pill ${live.active ? 'active' : ''}">
          ${esc(info.pill)}
        </span>
      </div>

      <p class="live-status-text">
        ${isConnecting ? icon('loader', 15, 'spin') : icon('radio', 15)}
        <span>${esc(info.label)}</span>
      </p>

      <div class="live-controls-grid">
        <button
          type="button"
          class="primary-btn live-main-btn tactile ${live.active ? 'danger' : ''}"
          data-action="live-toggle-session"
          ${isConnecting ? 'disabled' : ''}
        >
          ${
            isConnecting
              ? `${icon('loader', 18, 'spin')}<span>${live.status === 'reconnecting' ? 'Reconnecting...' : 'Starting...'}</span>`
              : live.active
                ? `${icon('stop', 18)}<span>Stop Live</span>`
                : `${icon('mic', 18)}<span>Start Live Listen</span>`
          }
        </button>

        <button
          type="button"
          class="icon-btn live-action-btn tactile"
          data-action="live-decode-now"
          ${live.active && !isConnecting ? '' : 'disabled'}
          aria-label="Decode Now"
          title="Trigger an immediate Translation Card right now"
        >
          ${icon('sparkles', 17)}
          <span>Decode Now</span>
        </button>

        <button
          type="button"
          class="icon-btn live-action-btn tactile ${live.cameraOn ? 'active' : ''}"
          data-action="live-toggle-camera"
          aria-pressed="${live.cameraOn ? 'true' : 'false'}"
          aria-label="Toggle Camera Visual Cues"
          title="Stream 640x360 visual cues at <=1 FPS with zero renegotiation"
        >
          ${icon(live.cameraOn ? 'camera' : 'cameraOff', 17)}
          <span>${live.cameraOn ? 'Camera On' : 'Visual Cues'}</span>
        </button>

        <button
          type="button"
          class="icon-btn live-action-btn tactile ${live.whisperEnabled ? 'active' : ''}"
          data-action="live-toggle-whisper"
          aria-pressed="${live.whisperEnabled ? 'true' : 'false'}"
          aria-label="Toggle Earpiece Whisper Audio"
          title="Silent visual cards by default; enable for brief earpiece whisper"
        >
          ${icon(live.whisperEnabled ? 'volume' : 'volumeOff', 17)}
          <span>${live.whisperEnabled ? 'Whisper On' : 'Silent Mode'}</span>
        </button>

        ${
          live.active
            ? `
          <button
            type="button"
            class="icon-btn live-action-btn tactile ${live.muted ? 'active' : ''}"
            data-action="live-toggle-mute"
            aria-pressed="${live.muted ? 'true' : 'false'}"
            aria-label="${live.muted ? 'Unmute microphone' : 'Mute microphone'}"
          >
            ${icon(live.muted ? 'micOff' : 'mic', 17)}
            <span>${live.muted ? 'Muted' : 'Mic Live'}</span>
          </button>`
            : `
          <button
            type="button"
            class="icon-btn live-action-btn tactile"
            data-action="live-preview-sample"
            aria-label="Preview a simulated live Translation Card"
            title="See how a live-decoded card looks without using the mic"
          >
            ${icon('eye', 17)}
            <span>Preview Card</span>
          </button>`
        }
      </div>

      ${
        live.whisperEnabled
          ? `<div class="live-whisper-hint">${icon('headphones', 14)}<span>Earpiece Whisper enabled — use headphones to prevent echo.</span></div>`
          : ''
      }
      ${renderCameraPreview(live)}
      ${renderTranscriptStrip(live)}
    </section>

    ${errorBanner}
    ${noticeBanner}
    ${renderCardHistory(live)}
    ${renderTranslationCard(activeCard, { lensOpen: state.lensOpen, copiedId: state.copiedId })}
  `;
}
