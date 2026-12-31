// made by alienGraphs | Dr. Tony Attwood-grounded Translation Card HTML renderer

import { esc, icon } from './icons.js';

// ===== HELPERS =====
function confidenceLabel(level) {
  if (level === 'likely') return 'Likely';
  if (level === 'less_likely') return 'Less likely';
  return 'Possible';
}

// ===== CARD RENDERER =====
export function renderTranslationCard(card, { lensOpen, copiedId, savedKeys = {} }) {
  if (!card) return '';

  const isPreview = card.source === 'sample_preview';
  const cardSaved = Boolean(savedKeys[`card-${card.literalWords}`]);
  const latencyBadge = card.latencyMs
    ? `<span class="meta-pill">${(card.latencyMs / 1000).toFixed(1)}s</span>`
    : '';

  const toneChips = (card.toneMarkers || [])
    .map(
      (m) => `
      <span class="cue-chip">
        <span>${esc(m.label)}</span>
        <span class="cue-chip-src">${esc(m.source)}</span>
      </span>`,
    )
    .join('');

  const visualChips = (card.visualCues || [])
    .map(
      (cue) => `
      <span class="cue-chip">
        ${icon('eye', 12)}
        <span>${esc(cue)}</span>
      </span>`,
    )
    .join('');

  const cuesSection =
    toneChips || visualChips
      ? `
      <div>
        <p class="section-kicker">${icon('activity', 13)}<span>Observable Delivery Cues</span></p>
        <div class="chip-row">${toneChips}${visualChips}</div>
      </div>`
      : '';

  const possibilitiesHtml = (card.possibilities || [])
    .map(
      (item) => `
      <div class="possibility-item">
        <div class="possibility-top">
          <span class="conf-badge ${esc(item.confidence)}">
            ${esc(confidenceLabel(item.confidence))} · ~${Number(item.confidencePercent)}%
          </span>
        </div>
        <div class="conf-meter" aria-hidden="true">
          <div class="conf-fill ${esc(item.confidence)}" style="width:${Number(item.confidencePercent)}%"></div>
        </div>
        <p class="possibility-meaning">${esc(item.meaning)}</p>
        <p class="possibility-evidence">Cue: ${esc(item.evidence)}</p>
      </div>`,
    )
    .join('');

  const clarifyHtml = (card.clarifyingQuestions || [])
    .map((item, idx) => {
      const cid = `q-${idx}`;
      const qSaved = Boolean(savedKeys[`clarify-${item.question}`]);
      return `
      <div class="clarify-item">
        <div>
          <p class="clarify-q">“${esc(item.question)}”</p>
          <p class="clarify-why">${esc(item.whyItWorks)}</p>
        </div>
        <div style="display:flex;gap:6px;flex-shrink:0">
          <button
            type="button"
            class="icon-btn tactile ${qSaved ? 'active' : ''}"
            style="min-width:38px;min-height:38px;padding:0"
            data-save-clarify-idx="${idx}"
            aria-label="Save clarifying question"
            title="${qSaved ? 'Saved to library' : 'Save question to phrasebook'}"
          >
            ${icon(qSaved ? 'check' : 'bookmark', 15)}
          </button>
          <button
            type="button"
            class="icon-btn tactile"
            style="min-width:38px;min-height:38px;padding:0"
            data-copy-id="${cid}"
            data-copy-text="${esc(item.question)}"
            aria-label="Copy clarifying question"
            title="Copy question"
          >
            ${icon(copiedId === cid ? 'check' : 'copy', 15)}
          </button>
        </div>
      </div>`;
    })
    .join('');

  const repliesHtml = (card.responseOptions || [])
    .map((opt, idx) => {
      const cid = `r-${idx}`;
      return `
      <div class="reply-card">
        <div class="reply-top">
          <span class="reply-style">${esc(opt.style)}</span>
          <button
            type="button"
            class="icon-btn tactile"
            style="min-width:36px;min-height:36px;padding:0"
            data-copy-id="${cid}"
            data-copy-text="${esc(opt.reply)}"
            aria-label="Copy ${esc(opt.style)} reply"
            title="Copy reply"
          >
            ${icon(copiedId === cid ? 'check' : 'copy', 14)}
          </button>
        </div>
        <p class="reply-text">“${esc(opt.reply)}”</p>
        <p class="reply-signals"><strong>Signals:</strong> ${esc(opt.signals)}</p>
      </div>`;
    })
    .join('');

  const lens = card.attwoodLens || {};
  const lensDrawer = lensOpen
    ? `
      <div class="attwood-body">
        <p><strong>Pragmatic pattern:</strong> ${esc(lens.pragmaticBreakdown)}</p>
        <p><strong>Double Empathy bridge:</strong> ${esc(lens.doubleEmpathyNote)}</p>
        <p><strong>Energy tip:</strong> ${esc(lens.energyTip)}</p>
      </div>`
    : '';

  return `
    <article class="tcard" aria-label="Decoded translation card">
      <div class="tcard-head">
        <h2 class="tcard-headline">${esc(card.summaryHeadline)}</h2>
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
          <span class="meta-pill ${isPreview ? 'preview' : ''}">
            ${isPreview ? 'Preview Sample' : card.source === 'gemini_live' ? 'Gemini Live' : 'Live Decode'}
          </span>
          ${latencyBadge}
          <button
            type="button"
            class="icon-btn tactile ${cardSaved ? 'active' : ''}"
            style="min-height:34px;padding:0 10px"
            data-action="save-decoded-card"
            aria-label="Save decoded card to library"
            title="Save text-only Social Autopsy card"
          >
            ${icon(cardSaved ? 'check' : 'bookmark', 14)}
            <span>${cardSaved ? 'Saved' : 'Save'}</span>
          </button>
        </div>
      </div>

      <div class="literal-box">
        <p class="section-kicker">${icon('quote', 13)}<span>Literal Words</span></p>
        <p class="literal-quote">“${esc(card.literalWords)}”</p>
      </div>

      ${cuesSection}

      <div>
        <p class="section-kicker"><span>Possible Meanings (Not Mind-Reading)</span></p>
        <div class="stack-list">${possibilitiesHtml}</div>
      </div>

      <div>
        <p class="section-kicker">${icon('help', 13)}<span>Safe Clarifying Questions</span></p>
        <div class="stack-list">${clarifyHtml}</div>
      </div>

      <div>
        <p class="section-kicker">${icon('reply', 13)}<span>Response Options &amp; What Each Signals</span></p>
        <div class="reply-grid">${repliesHtml}</div>
      </div>

      <div>
        <button
          type="button"
          class="attwood-toggle tactile"
          data-action="toggle-lens"
          aria-expanded="${lensOpen ? 'true' : 'false'}"
        >
          <span style="display:inline-flex;align-items:center;gap:8px">
            ${icon('brain', 17)}
            <span>Attwood Lens: ${esc(lens.patternName || 'Pragmatic Pattern')}</span>
          </span>
          ${icon(lensOpen ? 'chevUp' : 'chevDown', 18)}
        </button>
        ${lensDrawer}
      </div>

      <p class="humility-note">
        Interpretations are educated possibilities based on observable cues — asking a brief clarifying question is always the surest signal.
      </p>
    </article>`;
}
