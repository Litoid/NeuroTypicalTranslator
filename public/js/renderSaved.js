// made by alienGraphs | Saved tab renderer: Optional Google Sign-In, Social Autopsy Journal & Personal Phrasebook

import { esc, icon } from './icons.js';

// ===== CONSTANTS =====
const KIND_META = Object.freeze({
  decoded_card: { label: 'Decoded Card', iconName: 'decode' },
  express_phrasing: { label: 'Express Phrasing', iconName: 'express' },
  clarifying_question: { label: 'Clarifying Q', iconName: 'help' },
});

const FILTERS = Object.freeze([
  { id: 'all', label: 'All' },
  { id: 'decoded_card', label: 'Decoded' },
  { id: 'express_phrasing', label: 'Phrasings' },
  { id: 'clarifying_question', label: 'Questions' },
]);

// ===== ACCOUNT HEADER =====
function renderAccountPanel(state) {
  const sv = state.saved;
  const standaloneFallback = sv.showStandaloneSignInLink
    ? `<a class="saved-browser-link tactile" href="${esc(sv.standaloneUrl)}" target="_blank" rel="noopener noreferrer">${icon('arrowRight', 15)}<span>Open in Browser to Sign In</span></a>`
    : '';

  if (!sv.user) {
    return `
      <section class="panel saved-auth-panel" aria-label="Optional cloud sync">
        <div class="panel-header" style="margin-bottom:0">
          <h2 class="panel-title">${icon('saved', 18)}<span>Saved Social Autopsy &amp; Phrasebook</span></h2>
          <span class="meta-pill">Optional Sync</span>
        </div>
        <p class="saved-lead">
          Decode, Live, and Express always work instantly without login. Sign in with Google optionally to save text-only decoded cards, favorite clarifying questions, Express scripts, and sensory preferences across devices.
        </p>
        <div class="status-banner info" style="align-items:center">
          ${icon('shield', 18)}
          <span><strong>Strictly text-only storage.</strong> Zero raw audio, video, or screenshots are ever saved.</span>
        </div>
        <div class="saved-auth-actions">
          <button
            type="button"
            class="primary-btn tactile"
            data-action="google-signin"
            ${sv.authBusy || !sv.configured ? 'disabled' : ''}
          >
            ${
              sv.authBusy
                ? `${icon('loader', 16, 'spin')}<span>Signing in...</span>`
                : `${icon('user', 16)}<span>Sign in with Google</span>`
            }
          </button>
          ${standaloneFallback}
        </div>
        ${!sv.configured && sv.authReady ? '<p class="saved-muted">Cloud sync config not detected on this server instance.</p>' : ''}
      </section>`;
  }

  return `
    <section class="panel saved-user-panel" aria-label="Signed-in account and synced preferences">
      <div class="saved-user-row">
        <div class="saved-user-info">
          <span class="saved-avatar">${icon('user', 18)}</span>
          <div>
            <p class="saved-user-name">${esc(sv.user.displayName)}</p>
            <p class="saved-user-sub">
              ${sv.items.length} saved · Synced: ${state.calmMode ? 'Calm' : 'Standard'} · ${state.darkMode ? 'Dark' : 'Light'} · ${state.thinkingDepth === 'medium' ? 'Deep' : 'Fast'}
            </p>
          </div>
        </div>
        <div class="saved-user-actions">
          <button
            type="button"
            class="icon-btn tactile ${sv.quickOpen ? 'active' : ''}"
            data-action="toggle-quick-phrase"
            aria-label="Add custom phrase"
            title="Add custom phrase to phrasebook"
          >
            ${icon('plus', 16)}
            <span>Add</span>
          </button>
          <button
            type="button"
            class="icon-btn tactile"
            data-action="google-signout"
            aria-label="Sign out"
            title="Sign out"
          >
            ${icon('logOut', 16)}
          </button>
        </div>
      </div>
    </section>`;
}

// ===== QUICK ADD FORM =====
function renderQuickAddForm(state) {
  const sv = state.saved;
  if (!sv.user || !sv.quickOpen) return '';
  return `
    <section class="panel saved-quick-panel" aria-label="Add personal phrase">
      <div class="panel-header" style="margin-bottom:4px">
        <h3 class="panel-title">${icon('plus', 16)}<span>Add Personal Script</span></h3>
        <div class="saved-quick-kinds">
          <button type="button" class="preset-pill tactile ${sv.quickKind === 'express_phrasing' ? 'active' : ''}" data-quick-kind="express_phrasing">Phrasing</button>
          <button type="button" class="preset-pill tactile ${sv.quickKind === 'clarifying_question' ? 'active' : ''}" data-quick-kind="clarifying_question">Question</button>
        </div>
      </div>
      <input
        id="quick-phrase-title"
        class="composer-note"
        style="margin-top:0"
        type="text"
        maxlength="200"
        value="${esc(sv.quickTitle)}"
        placeholder="Short label (e.g., 'Buy time in loud meeting')"
        aria-label="Script label"
      />
      <textarea
        id="quick-phrase-text"
        class="composer-textarea"
        style="min-height:80px"
        maxlength="1200"
        placeholder="Type the exact phrasing or clarifying question you want handy..."
        aria-label="Script text"
      >${esc(sv.quickText)}</textarea>
      <div class="saved-quick-footer">
        <button type="button" class="icon-btn tactile" data-action="toggle-quick-phrase">Cancel</button>
        <button type="button" class="primary-btn tactile" data-action="submit-quick-phrase">
          ${icon('bookmark', 15)}<span>Save Script</span>
        </button>
      </div>
    </section>`;
}

// ===== FILTER & ITEMS LIST =====
function renderSavedItemCard(item, sv, copiedId) {
  const meta = KIND_META[item.kind] || KIND_META.decoded_card;
  const cid = `sv-${item.id}`;
  const copied = copiedId === cid;
  const editing = sv.editingNoteId === item.id;

  const noteBlock = editing
    ? `
      <div class="saved-note-form">
        <textarea id="saved-note-editor" class="composer-note" style="min-height:64px;width:100%" maxlength="600" placeholder="Add a personal Social Autopsy reflection...">${esc(sv.noteDraft)}</textarea>
        <div class="saved-note-actions">
          <button type="button" class="icon-btn tactile" data-action="cancel-note-edit">Cancel</button>
          <button type="button" class="primary-btn tactile" data-save-note-id="${esc(item.id)}">Save Note</button>
        </div>
      </div>`
    : item.note
      ? `<p class="saved-note-text"><strong>Note:</strong> ${esc(item.note)}</p>`
      : '';

  return `
    <article class="saved-card">
      <div class="saved-card-top">
        <div class="saved-badges">
          <span class="meta-pill">${icon(meta.iconName, 13)} ${esc(meta.label)}</span>
          <span class="meta-pill">${esc(item.contextPreset)}</span>
        </div>
        <div class="saved-card-actions">
          <button
            type="button"
            class="icon-btn tactile"
            style="min-width:36px;min-height:36px;padding:0"
            data-copy-id="${cid}"
            data-copy-text="${esc(item.primaryText)}"
            aria-label="Copy saved text"
            title="Copy text"
          >${icon(copied ? 'check' : 'copy', 15)}</button>
          <button
            type="button"
            class="icon-btn tactile"
            style="min-width:36px;min-height:36px;padding:0"
            data-saved-rehearse-text="${esc(item.primaryText)}"
            aria-label="Rehearse this script out loud"
            title="Rehearse in Express"
          >${icon('mic', 15)}</button>
          <button
            type="button"
            class="icon-btn tactile"
            style="min-width:36px;min-height:36px;padding:0"
            data-edit-note-id="${esc(item.id)}"
            aria-label="Edit reflection note"
            title="Add or edit reflection note"
          >${icon('edit', 15)}</button>
          <button
            type="button"
            class="icon-btn tactile"
            style="min-width:36px;min-height:36px;padding:0"
            data-delete-saved-id="${esc(item.id)}"
            aria-label="Delete saved item"
            title="Delete item"
          >${icon('trash', 15)}</button>
        </div>
      </div>
      <h3 class="saved-card-title">${esc(item.title)}</h3>
      <p class="saved-card-quote">“${esc(item.primaryText)}”</p>
      ${item.secondaryText ? `<p class="saved-card-secondary">${esc(item.secondaryText)}</p>` : ''}
      ${item.patternName ? `<span class="cue-chip">${icon('brain', 12)}<span>${esc(item.patternName)}</span></span>` : ''}
      ${noteBlock}
    </article>`;
}

// ===== MAIN SAVED VIEW =====
export function renderSavedView(state) {
  const sv = state.saved;
  const errBanner = sv.syncError
    ? `<div class="status-banner error" role="alert">${icon('alert', 18)}<span>${esc(sv.syncError)}</span></div>`
    : '';
  const noticeBanner = sv.syncNotice
    ? `<div class="status-banner info" role="status">${icon('info', 18)}<span>${esc(sv.syncNotice)}</span></div>`
    : '';

  if (!sv.user) {
    return `${renderAccountPanel(state)}${errBanner}${noticeBanner}`;
  }

  const q = sv.searchQuery.trim().toLowerCase();
  const filtered = sv.items.filter((item) => {
    if (sv.filterKind !== 'all' && item.kind !== sv.filterKind) return false;
    if (!q) return true;
    const hay = `${item.title} ${item.primaryText} ${item.secondaryText} ${item.patternName} ${item.note}`.toLowerCase();
    return hay.includes(q);
  });

  const filterPills = FILTERS.map((f) => {
    const count =
      f.id === 'all' ? sv.items.length : sv.items.filter((i) => i.kind === f.id).length;
    return `
      <button
        type="button"
        class="preset-pill tactile ${sv.filterKind === f.id ? 'active' : ''}"
        data-saved-filter="${f.id}"
      >
        <span>${f.label}</span>
        <span class="saved-count">${count}</span>
      </button>`;
  }).join('');

  const listHtml = filtered.length
    ? `<div class="saved-list">${filtered.map((item) => renderSavedItemCard(item, sv, state.copiedId)).join('')}</div>`
    : `
      <div class="panel saved-empty">
        <p style="margin:0;color:var(--text-secondary)">
          ${sv.items.length ? 'No saved items match your filter.' : 'Your phrasebook is empty. Tap the bookmark icon on any Decoded card, Clarifying Question, or Express phrasing — or tap Add above.'}
        </p>
      </div>`;

  return `
    ${renderAccountPanel(state)}
    ${errBanner}
    ${noticeBanner}
    ${renderQuickAddForm(state)}
    <section class="panel saved-filter-panel" aria-label="Filter saved items">
      <div class="saved-filter-row">${filterPills}</div>
      <input
        id="saved-search-input"
        class="composer-note"
        style="margin-top:8px"
        type="search"
        value="${esc(sv.searchQuery)}"
        placeholder="Search saved cards, scripts, or patterns..."
        aria-label="Search saved library"
      />
    </section>
    ${listHtml}
  `;
}
