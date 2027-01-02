// made by alienGraphs | Express tab renderer: Emotional Thermometer, 3 Phrasings, Double Empathy & Rehearse Out Loud

import { esc, icon } from './icons.js';

// ===== THERMOMETER & REHEARSE BADGE METADATA =====
const THERMOMETER_STEPS = Object.freeze([
  { level: 1, short: 'Calm', label: 'Calm & Steady', hint: 'Balanced bandwidth' },
  { level: 2, short: 'Mild', label: 'Mild Friction', hint: 'Slight tension' },
  { level: 3, short: 'Rising', label: 'Rising Load', hint: 'Protect energy early' },
  { level: 4, short: 'Overload', label: 'Sensory / Emotional Overload', hint: 'Keep words short' },
  { level: 5, short: 'Critical', label: 'Near Shutdown / Meltdown', hint: '1-sentence exit' },
]);

function getRehearseBadgeState(rh) {
  if (rh.retryHint) return { label: rh.retryHint, cls: 'live-status-pill active', spin: true, iconName: 'loader' };
  if (rh.status === 'connecting') return { label: 'Connecting...', cls: 'live-status-pill active', spin: true, iconName: 'loader' };
  if (rh.status === 'reconnecting') return { label: 'Reconnecting...', cls: 'live-status-pill active', spin: true, iconName: 'loader' };
  if (rh.status === 'decoding') return { label: 'Coaching...', cls: 'live-status-pill active', spin: true, iconName: 'loader' };
  if (rh.active && rh.muted) return { label: 'Muted', cls: 'live-status-pill', spin: false, iconName: 'micOff' };
  if (rh.active) return { label: 'Live', cls: 'live-status-pill active', spin: false, iconName: 'live' };
  if (rh.status === 'error') return { label: 'Paused', cls: '', spin: false, iconName: 'alert' };
  return { label: 'Voice Practice', cls: '', spin: false, iconName: 'radio' };
}

// ===== PRACTICE DROPDOWN DRAWER =====
function renderExpressPracticeDrawer(state) {
  if (!state.express.practiceOpen) return '';
  const demos = (state.express.demos || []).slice(0, 3);
  if (!demos.length) return '';

  const items = demos
    .map((demo) => {
      const selected = state.express.selectedDemoId === demo.id;
      return `
        <button
          type="button"
          class="express-demo-chip tactile ${selected ? 'selected' : ''}"
          data-express-demo="${esc(demo.id)}"
          ${state.express.busy ? 'disabled' : ''}
        >
          <span class="express-demo-title">${esc(demo.title)}</span>
          <span class="express-demo-sub">${esc(demo.subtitle)}</span>
        </button>`;
    })
    .join('');

  return `
    <div class="training-drawer" aria-label="Express practice scenarios">
      <p class="training-hint">Pick a scenario to pre-fill below, review or edit it, then tap 3 Phrasings.</p>
      <div class="express-demo-grid">${items}</div>
    </div>`;
}

// ===== EMOTIONAL THERMOMETER (BLUE -> YELLOW -> RED GRADIENT) =====
function renderThermometerSelector(level) {
  const activeStep = THERMOMETER_STEPS[level - 1] || THERMOMETER_STEPS[2];
  const buttons = THERMOMETER_STEPS.map(
    (step) => `
      <button
        type="button"
        class="therm-step tactile level-${step.level} ${level === step.level ? 'active' : ''}"
        data-thermometer="${step.level}"
        aria-pressed="${level === step.level ? 'true' : 'false'}"
        aria-label="Level ${step.level}: ${step.label}"
      >
        <span class="therm-num">${step.level}</span>
        <span class="therm-short">${step.short}</span>
      </button>`,
  ).join('');

  return `
    <div class="therm-box" style="margin-top:0" role="group" aria-label="Emotional Thermometer 1 to 5">
      <div class="therm-head">
        <span class="section-kicker" style="margin:0">${icon('thermometer', 14)}Emotional Thermometer (1–5)</span>
        <span class="therm-badge level-${activeStep.level}">${activeStep.level}/5 · ${esc(activeStep.label)}</span>
      </div>
      <div class="therm-gradient-bar" aria-hidden="true"></div>
      <div class="therm-grid">${buttons}</div>
      <p class="therm-hint">${esc(activeStep.hint)}</p>
    </div>`;
}

// ===== EXPRESS COMPOSER =====
function renderExpressComposer(state) {
  const ex = state.express;
  const canSubmit = !ex.busy && !ex.recording && !ex.transcribing && ex.rawThought.trim().length > 0;
  const voiceLabel = ex.transcribing
    ? 'Transcribing...'
    : ex.recording
      ? 'Stop'
      : 'Voice';
  const submitLabel = ex.retryHint || 'Translating...';

  return `
    <section class="panel composer-panel" aria-label="Express raw thought composer">
      <div class="composer-top-row">
        <label for="express-text" class="composer-label">What do you want to say?</label>
        <button
          type="button"
          class="icon-btn tactile training-toggle-btn ${ex.practiceOpen ? 'active' : ''}"
          data-action="toggle-express-practice"
          aria-expanded="${ex.practiceOpen ? 'true' : 'false'}"
        >
          ${icon('shuffle', 15)}
          <span>Practice</span>
          ${icon(ex.practiceOpen ? 'chevUp' : 'chevDown', 15)}
        </button>
      </div>
      ${renderExpressPracticeDrawer(state)}
      ${renderThermometerSelector(ex.thermometerLevel)}
      <textarea
        id="express-text"
        class="composer-textarea"
        placeholder="Say or type your raw thought in English, Spanish, or both (e.g., &ldquo;This room is too loud and I need 20 minutes to reset&rdquo;)..."
        aria-label="Raw literal thought or sensory state"
      >${esc(ex.rawThought)}</textarea>
      <div class="composer-actions">
        <div class="media-toolbar">
          <button
            type="button"
            class="icon-btn tactile ${ex.recording || ex.transcribing ? 'active btn-processing' : ''}"
            data-action="toggle-express-voice"
            ${ex.transcribing ? 'disabled' : ''}
            aria-pressed="${ex.recording ? 'true' : 'false'}"
            aria-label="${ex.recording ? 'Stop voice recording' : 'Record bilingual voice note'}"
          >
            ${ex.transcribing ? icon('loader', 16, 'spin') : icon(ex.recording ? 'stop' : 'mic', 16)}
            <span>${voiceLabel}</span>
          </button>
          <button
            type="button"
            class="icon-btn tactile ${ex.rehearse.open ? 'active' : ''}"
            data-action="toggle-rehearse-drawer"
            aria-expanded="${ex.rehearse.open ? 'true' : 'false'}"
          >
            ${icon('headphones', 16)}
            <span>Rehearse</span>
          </button>
        </div>
        <button
          type="button"
          class="primary-btn tactile ${ex.busy ? 'btn-processing' : ''}"
          data-action="submit-express"
          ${canSubmit ? '' : 'disabled'}
        >
          ${
            ex.busy
              ? `${icon('loader', 17, 'spin')}<span>${esc(submitLabel)}</span>`
              : `<span>3 Phrasings</span>${icon('arrowRight', 17)}`
          }
        </button>
      </div>
    </section>`;
}

// ===== EXPRESS RESULT CARD =====
function renderExpressCard(card, copiedId, savedKeys = {}) {
  if (!card) return '';

  const sourceBadge =
    card.source === 'sample_preview'
      ? '<span class="meta-pill preview">Sample Preview</span>'
      : `<span class="meta-pill">${card.thinkingLevel === 'medium' ? 'Deep (Med)' : 'Fast (Low)'}${card.latencyMs ? ` · ${(card.latencyMs / 1000).toFixed(1)}s` : ''}</span>`;

  const phrasingsHtml = card.phrasings
    .map((opt, idx) => {
      const cid = `exp-${opt.id}`;
      const copied = copiedId === cid;
      const saved = Boolean(savedKeys[`express-${opt.phrasing}`]);
      return `
        <article class="phrasing-card">
          <div class="phrasing-top">
            <span class="phrasing-style">${esc(opt.style)}</span>
            <div class="phrasing-actions">
              <button
                type="button"
                class="copy-btn tactile ${saved ? 'copied' : ''}"
                data-save-express-idx="${idx}"
                aria-label="Save ${esc(opt.style)} phrasing"
                title="${saved ? 'Saved to phrasebook' : 'Save phrasing to phrasebook'}"
              >
                ${icon(saved ? 'check' : 'bookmark', 14)}
                <span>${saved ? 'Saved' : 'Save'}</span>
              </button>
              <button
                type="button"
                class="copy-btn tactile"
                data-rehearse-script="${esc(opt.phrasing)}"
                aria-label="Rehearse ${esc(opt.style)} out loud"
                title="Rehearse this phrasing out loud"
              >
                ${icon('mic', 14)}
                <span>Rehearse</span>
              </button>
              <button
                type="button"
                class="copy-btn tactile ${copied ? 'copied' : ''}"
                data-copy-id="${cid}"
                data-copy-text="${esc(opt.phrasing)}"
                aria-label="Copy ${esc(opt.style)} phrasing"
              >
                ${icon(copied ? 'check' : 'copy', 14)}
                <span>${copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </div>
          <p class="phrasing-script">“${esc(opt.phrasing)}”</p>
          <p class="phrasing-signals"><strong>Signals to NT listener:</strong> ${esc(opt.whatItSignals)}</p>
          <p class="phrasing-when">${esc(opt.whenToUse)}</p>
        </article>`;
    })
    .join('');

  return `
    <article class="tcard" aria-label="Express phrasings result">
      <div class="tcard-head">
        <h2 class="tcard-headline">${esc(card.summaryHeadline)}</h2>
        ${sourceBadge}
      </div>

      <div class="therm-result-banner level-${card.thermometer.level}">
        <div class="therm-result-top">
          ${icon('thermometer', 16)}
          <strong>Thermometer ${card.thermometer.level}/5 · ${esc(card.thermometer.label)}</strong>
        </div>
        <p class="therm-result-tip">${esc(card.thermometer.regulationTip)}</p>
      </div>

      <div>
        <h3 class="section-kicker">${icon('reply', 14)}3 Authentic Phrasings</h3>
        <div class="phrasing-grid">${phrasingsHtml}</div>
      </div>

      <div class="bridge-box">
        <h3 class="section-kicker" style="margin-bottom:8px">${icon('bridge', 14)}Double Empathy Bridge</h3>
        <p class="bridge-line"><strong>Your need:</strong> ${esc(card.doubleEmpathyBridge.neurodivergentNeed)}</p>
        <p class="bridge-line"><strong>What reassures an NT listener:</strong> ${esc(card.doubleEmpathyBridge.neurotypicalTakeaway)}</p>
        <p class="bridge-note">${esc(card.doubleEmpathyBridge.bridgeNote)}</p>
      </div>
    </article>`;
}

// ===== REHEARSE OUT LOUD PANEL (USES ACTIVE TOP-BAR CONTEXT PRESET) =====
function renderRehearsePanel(state) {
  const rh = state.express.rehearse;
  if (!rh.open) return '';

  const isConnecting = rh.status === 'connecting' || rh.status === 'reconnecting';
  const badge = getRehearseBadgeState(rh);

  const transcriptHtml = rh.transcriptLines.length
    ? `
      <div class="live-transcript-strip" aria-live="polite">
        <span class="live-transcript-label">${icon('radio', 13)}Practice Transcript</span>
        <div class="live-transcript-lines">
          ${rh.transcriptLines
            .map(
              (line) =>
                `<p class="live-transcript-line ${line.isFinal ? '' : 'interim'}"><strong>${esc(line.role)}:</strong> ${esc(line.text)}</p>`,
            )
            .join('')}
        </div>
      </div>`
    : '';

  const activeFeedback = rh.feedbackCards[rh.selectedFeedbackIdx] || null;
  const feedbackHtml = activeFeedback
    ? `
      <div class="rehearse-feedback-card" aria-label="Post-turn rehearsal feedback">
        <div class="panel-header" style="margin-bottom:6px">
          <span class="section-kicker" style="margin:0">${icon('brain', 14)}Post-Turn Coaching</span>
          <span class="therm-badge level-${activeFeedback.thermometerCheck}">Load Check ${activeFeedback.thermometerCheck}/5</span>
        </div>
        ${activeFeedback.partnerReply ? `<p class="rehearse-reply"><strong>Partner said:</strong> “${esc(activeFeedback.partnerReply)}”</p>` : ''}
        <p class="rehearse-line"><strong>What landed well:</strong> ${esc(activeFeedback.whatLandedWell)}</p>
        <p class="rehearse-line"><strong>How it likely landed:</strong> ${esc(activeFeedback.listenerPerception)}</p>
        <p class="rehearse-line"><strong>Optional tweak:</strong> ${esc(activeFeedback.concreteTweak)}</p>
        <p class="rehearse-pace">${esc(activeFeedback.pacingNote)}</p>
      </div>`
    : '';

  const historyPills =
    rh.feedbackCards.length > 1
      ? `<div class="live-history-row">${rh.feedbackCards
          .map(
            (_, idx) => `
              <button
                type="button"
                class="live-history-pill tactile ${idx === rh.selectedFeedbackIdx ? 'active' : ''}"
                data-rehearse-feedback-idx="${idx}"
              >Turn ${rh.feedbackCards.length - idx}</button>`,
          )
          .join('')}</div>`
      : '';

  return `
    <section class="panel rehearse-panel" aria-label="Rehearse Out Loud voice role-play">
      <div class="panel-header" style="margin-bottom:0">
        <h2 class="panel-title">${icon('headphones', 17)}<span>Rehearse Out Loud</span></h2>
        <span class="meta-pill ${badge.cls}" style="display:inline-flex;align-items:center;gap:5px">
          ${icon(badge.iconName, 13, badge.spin ? 'spin' : '')}
          <span>${esc(badge.label)}</span>
        </span>
      </div>
      ${rh.targetScript ? `<div class="literal-box"><p class="section-kicker" style="margin-bottom:4px">Practicing script</p><p class="literal-quote">“${esc(rh.targetScript)}”</p></div>` : ''}
      <div class="rehearse-controls">
        <button
          type="button"
          class="primary-btn tactile ${rh.active ? 'live-main-btn danger' : ''} ${isConnecting ? 'btn-processing' : ''}"
          data-action="rehearse-toggle"
          ${isConnecting ? 'disabled' : ''}
        >
          ${
            isConnecting
              ? `${icon('loader', 17, 'spin')}<span>Connecting...</span>`
              : rh.active
                ? `${icon('stop', 17)}<span>End</span>`
                : `${icon('mic', 17)}<span>Start</span>`
          }
        </button>
        <button
          type="button"
          class="icon-btn tactile ${rh.muted ? 'active' : ''}"
          data-action="rehearse-mute"
          ${rh.active ? '' : 'disabled'}
          aria-label="${rh.muted ? 'Unmute microphone' : 'Mute microphone'}"
          title="${rh.muted ? 'Mic Muted' : 'Mic On'}"
        >
          ${icon(rh.muted ? 'micOff' : 'mic', 18)}
        </button>
        ${
          rh.active
            ? `
          <button
            type="button"
            class="icon-btn tactile ${rh.status === 'decoding' ? 'btn-processing' : ''}"
            data-action="rehearse-feedback-now"
            aria-label="Get coaching tips on your last turn"
          >
            ${rh.status === 'decoding' ? icon('loader', 15, 'spin') : icon('sparkles', 16)}
            <span>Coach</span>
          </button>`
            : ''
        }
      </div>
      ${transcriptHtml}
      ${historyPills}
      ${feedbackHtml}
    </section>`;
}

// ===== MAIN EXPRESS VIEW =====
export function renderExpressView(state) {
  const noticeBanner = state.notice
    ? `<div class="status-banner info" role="status">${icon('info', 18)}<span>${esc(state.notice)}</span></div>`
    : '';

  return `
    ${renderExpressComposer(state)}
    ${noticeBanner}
    ${renderRehearsePanel(state)}
    ${renderExpressCard(state.express.card, state.copiedId, state.saved?.savedKeys)}
  `;
}
