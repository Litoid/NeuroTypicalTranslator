// made by alienGraphs | 3-tab Translation Card renderer (Meaning, Reply & Ask, Psychology Tips)

import { esc, icon } from './icons.js';

// ===== HELPERS =====
function confidenceLabel(level) {
  if (level === 'likely') return 'Likely';
  if (level === 'less_likely') return 'Less likely';
  return 'Possible';
}

const CARD_TABS = [
  { id: 'meaning', label: 'Meaning', iconName: 'sparkles' },
  { id: 'reply', label: 'Reply & Ask', iconName: 'reply' },
  { id: 'psych', label: 'Psychology Tips', iconName: 'lightbulb' },
];

// ===== TAB 1: MEANING =====
function renderMeaningTab(card) {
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
      <div class="card-block">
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

  return `
    <div class="literal-box">
      <p class="section-kicker">${icon('quote', 13)}<span>Literal Words</span></p>
      <p class="literal-quote">“${esc(card.literalWords)}”</p>
    </div>
    ${cuesSection}
    <div class="block-meaning">
      <p class="section-kicker">${icon('sparkles', 13)}<span>Most Likely Meanings (Not Mind-Reading)</span></p>
      <div class="stack-list">${possibilitiesHtml}</div>
    </div>`;
}

// ===== TAB 2: REPLY & ASK =====
function renderReplyTab(card, { copiedId, savedKeys }) {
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
            title="${qSaved ? 'Saved to phrasebook' : 'Save question to phrasebook'}"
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

  return `
    <div class="block-clarify">
      <p class="section-kicker">${icon('help', 13)}<span>Safe Clarifying Questions to Ask</span></p>
      <div class="stack-list">${clarifyHtml}</div>
    </div>
    <div class="block-reply">
      <p class="section-kicker">${icon('reply', 13)}<span>How to Reply &amp; What Each Option Signals</span></p>
      <div class="reply-grid">${repliesHtml}</div>
    </div>`;
}

// ===== TAB 3: PSYCHOLOGY TIPS =====
function renderPsychologyTab(card) {
  const lens = card.attwoodLens || {};
  return `
    <div class="block-psych">
      <div class="psych-pattern-head">
        ${icon('brain', 18)}
        <div>
          <p class="section-kicker" style="margin-bottom:2px"><span>Psychology-Based Insight</span></p>
          <h3 class="psych-pattern-title">${esc(lens.patternName || 'Social Communication Pattern')}</h3>
        </div>
      </div>

      <div class="psych-card">
        <p class="psych-card-label">Why people behave this way</p>
        <p class="psych-card-body">${esc(lens.pragmaticBreakdown || 'People often soften direct requests or feelings with indirect phrasing to avoid sounding harsh or causing friction.')}</p>
      </div>

      <div class="psych-card">
        <p class="psych-card-label">Two-way perspective bridge</p>
        <p class="psych-card-body">${esc(lens.doubleEmpathyNote || 'Direct communication and indirect social cushioning are two different styles — neither is wrong, and a quick clarifying question bridges both.')}</p>
      </div>

      <div class="psych-card">
        <p class="psych-card-label">Energy &amp; nervous-system tip</p>
        <p class="psych-card-body">${esc(lens.energyTip || 'Ask one short clarifying question early instead of spending hours replaying the conversation mentally.')}</p>
      </div>
    </div>`;
}

// ===== CARD RENDERER =====
export function renderTranslationCard(
  card,
  { activeTab = 'meaning', copiedId, savedKeys = {} } = {},
) {
  if (!card) return '';

  const safeTab = CARD_TABS.some((t) => t.id === activeTab) ? activeTab : 'meaning';
  const isPreview = card.source === 'sample_preview';
  const cardSaved = Boolean(savedKeys[`card-${card.literalWords}`]);
  const latencyBadge = card.latencyMs
    ? `<span class="meta-pill">${(card.latencyMs / 1000).toFixed(1)}s</span>`
    : '';

  const tabsHtml = CARD_TABS.map(
    (tab) => `
      <button
        type="button"
        role="tab"
        class="card-tab-btn tactile ${safeTab === tab.id ? 'active' : ''}"
        data-card-tab="${tab.id}"
        aria-selected="${safeTab === tab.id ? 'true' : 'false'}"
      >
        ${icon(tab.iconName, 15)}
        <span>${tab.label}</span>
      </button>`,
  ).join('');

  const tabBody =
    safeTab === 'reply'
      ? renderReplyTab(card, { copiedId, savedKeys })
      : safeTab === 'psych'
        ? renderPsychologyTab(card)
        : renderMeaningTab(card);

  return `
    <article class="tcard" aria-label="Decoded translation card">
      <div class="tcard-head">
        <h2 class="tcard-headline">${esc(card.summaryHeadline)}</h2>
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
          <span class="meta-pill ${isPreview ? 'preview' : ''}">
            ${isPreview ? 'Preview Sample' : card.source === 'gemini_live' ? 'Gemini Live' : 'Decoded'}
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

      <div class="card-tabs" role="tablist" aria-label="Translation sections">
        ${tabsHtml}
      </div>

      <div class="card-tab-panel" role="tabpanel">
        ${tabBody}
      </div>

      <p class="humility-note">
        Interpretations are educated possibilities based on observable cues — asking a brief clarifying question is always the surest signal.
      </p>
    </article>`;
}
