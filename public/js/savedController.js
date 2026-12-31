// made by alienGraphs | Saved Social Autopsy & Personal Phrasebook controller with optional Google Sign-In

import {
  createSavedItem,
  deleteSavedItem,
  getCurrentUser,
  getStandaloneSignInUrl,
  initFirebaseClient,
  isEmbeddedPreview,
  loadUserPreferences,
  saveUserPreferences,
  signInWithGoogle,
  signOutUser,
  subscribeAuthState,
  subscribeSavedItems,
  updateSavedItemNote,
} from './firebaseClient.js';

const POPUP_FALLBACK_CODES = new Set([
  'auth/popup-blocked',
  'auth/popup-closed-by-user',
  'auth/cancelled-popup-request',
  'auth/unauthorized-domain',
]);

// ===== INITIAL STATE =====
export function createInitialSavedState() {
  return {
    configured: false,
    authReady: false,
    authBusy: false,
    user: null,
    items: [],
    filterKind: 'all',
    searchQuery: '',
    quickOpen: false,
    quickKind: 'express_phrasing',
    quickTitle: '',
    quickText: '',
    editingNoteId: null,
    noteDraft: '',
    savedKeys: {},
    showStandaloneSignInLink: isEmbeddedPreview(),
    standaloneUrl: getStandaloneSignInUrl(),
    syncError: null,
    syncNotice: null,
  };
}

// ===== TEXT-ONLY PAYLOAD BUILDERS =====
export function buildDecodedCardSavedItem(card, contextPreset) {
  const topPossibility = card.possibilities?.[0];
  const tags = (card.toneMarkers || [])
    .map((m) => String(m.label || '').trim())
    .filter(Boolean)
    .slice(0, 6);
  return {
    kind: 'decoded_card',
    contextPreset: normalizePreset(contextPreset),
    title: card.summaryHeadline || 'Decoded Social Moment',
    primaryText: card.literalWords || '',
    secondaryText: topPossibility
      ? `${topPossibility.meaning} (${topPossibility.confidencePercent}%)`
      : '',
    patternName: card.attwoodLens?.patternName || 'Pragmatic Pattern',
    tags,
    note: '',
  };
}

export function buildClarifyingQuestionSavedItem(questionObj, card, contextPreset) {
  return {
    kind: 'clarifying_question',
    contextPreset: normalizePreset(contextPreset),
    title: card?.attwoodLens?.patternName || 'Clarifying Question',
    primaryText: questionObj.question || '',
    secondaryText: questionObj.whyItWorks || '',
    patternName: card?.summaryHeadline ? card.summaryHeadline.slice(0, 120) : '',
    tags: ['clarify'],
    note: '',
  };
}

export function buildExpressPhrasingSavedItem(opt, expressCard, contextPreset) {
  const therm = expressCard?.thermometer;
  return {
    kind: 'express_phrasing',
    contextPreset: normalizePreset(contextPreset),
    title: opt.style || 'Express Phrasing',
    primaryText: opt.phrasing || '',
    secondaryText: opt.whatItSignals || '',
    patternName: therm ? `Load ${therm.level}/5 · ${therm.label}` : 'Express Script',
    tags: [opt.id || 'phrasing'],
    note: opt.whenToUse || '',
  };
}

function normalizePreset(value) {
  return ['work', 'partner', 'friends', 'everyday'].includes(value) ? value : 'work';
}

// ===== CONTROLLER FACTORY =====
export function createSavedController({ state, render, onRehearseScript }) {
  let unsubItems = null;

  async function init() {
    const res = await initFirebaseClient();
    state.saved.configured = Boolean(res.configured);
    state.saved.authReady = true;
    if (!res.configured) {
      render();
      return;
    }

    subscribeAuthState((user) => {
      unsubItems?.();
      unsubItems = null;

      if (!user) {
        state.saved.user = null;
        state.saved.items = [];
        state.saved.editingNoteId = null;
        state.saved.syncError = null;
        render();
        return;
      }

      state.saved.user = {
        uid: user.uid,
        displayName: user.displayName || 'Signed-in User',
      };
      state.saved.syncError = null;

      loadUserPreferences(user.uid)
        .then((prefs) => {
          if (!prefs) return;
          state.calmMode = Boolean(prefs.calmMode);
          state.darkMode = Boolean(prefs.darkMode);
          if (prefs.thinkingDepth === 'low' || prefs.thinkingDepth === 'medium') {
            state.thinkingDepth = prefs.thinkingDepth;
          }
          render();
        })
        .catch(() => {});

      unsubItems = subscribeSavedItems(
        user.uid,
        (items) => {
          state.saved.items = items;
          render();
        },
        () => {
          state.saved.syncError = 'Could not load saved items. Check connection or sign in again.';
          render();
        },
      );
      render();
    });
  }

  async function ensureSignedIn() {
    const existing = getCurrentUser();
    if (existing) return existing;
    state.saved.authBusy = true;
    state.saved.syncError = null;
    state.saved.syncNotice = null;
    render();
    try {
      const user = await signInWithGoogle();
      return user;
    } catch (err) {
      const code = err?.code || '';
      if (POPUP_FALLBACK_CODES.has(code)) {
        state.saved.showStandaloneSignInLink = true;
        state.saved.standaloneUrl = getStandaloneSignInUrl();
        state.saved.syncError =
          'Sign-in popup was blocked or closed. Use "Open in Browser to Sign In" below.';
      } else {
        state.saved.syncError = err?.message || 'Google Sign-In failed.';
      }
      return null;
    } finally {
      state.saved.authBusy = false;
      render();
    }
  }

  async function saveTextItem(item, dedupeKey) {
    const user = await ensureSignedIn();
    if (!user) return false;
    try {
      await createSavedItem(user.uid, item);
      if (dedupeKey) state.saved.savedKeys[dedupeKey] = true;
      state.saved.syncNotice = 'Saved text-only entry to your personal library.';
      state.notice = 'Saved to your Saved library (text-only, zero media).';
      render();
      return true;
    } catch {
      state.saved.syncError = 'Could not save entry to Firestore.';
      render();
      return false;
    }
  }

  function syncSensoryPrefs() {
    const user = getCurrentUser();
    if (!user) return;
    void saveUserPreferences(user.uid, {
      displayName: user.displayName || '',
      calmMode: state.calmMode,
      darkMode: state.darkMode,
      thinkingDepth: state.thinkingDepth,
    }).catch(() => {});
  }

  function bindInputs(root) {
    const searchEl = root.querySelector('#saved-search-input');
    if (searchEl) {
      searchEl.addEventListener('input', (e) => {
        state.saved.searchQuery = e.target.value;
        render();
        const next = document.getElementById('saved-search-input');
        if (next) {
          next.focus();
          next.setSelectionRange(next.value.length, next.value.length);
        }
      });
    }

    const qTitle = root.querySelector('#quick-phrase-title');
    if (qTitle) {
      qTitle.addEventListener('input', (e) => {
        state.saved.quickTitle = e.target.value;
      });
    }

    const qText = root.querySelector('#quick-phrase-text');
    if (qText) {
      qText.addEventListener('input', (e) => {
        state.saved.quickText = e.target.value;
      });
    }

    const noteEl = root.querySelector('#saved-note-editor');
    if (noteEl) {
      noteEl.addEventListener('input', (e) => {
        state.saved.noteDraft = e.target.value;
      });
    }
  }

  function handleAction(target) {
    if (target.dataset.savedFilter) {
      state.saved.filterKind = target.dataset.savedFilter;
      render();
      return true;
    }

    if (target.dataset.quickKind) {
      state.saved.quickKind = target.dataset.quickKind;
      render();
      return true;
    }

    if (target.dataset.saveClarifyIdx !== undefined) {
      const idx = Number(target.dataset.saveClarifyIdx);
      const q = state.card?.clarifyingQuestions?.[idx];
      if (q) {
        const item = buildClarifyingQuestionSavedItem(q, state.card, state.contextPreset);
        void saveTextItem(item, `clarify-${q.question}`);
      }
      return true;
    }

    if (target.dataset.saveExpressIdx !== undefined) {
      const idx = Number(target.dataset.saveExpressIdx);
      const opt = state.express.card?.phrasings?.[idx];
      if (opt) {
        const item = buildExpressPhrasingSavedItem(opt, state.express.card, state.contextPreset);
        void saveTextItem(item, `express-${opt.phrasing}`);
      }
      return true;
    }

    if (target.dataset.editNoteId) {
      const id = target.dataset.editNoteId;
      const found = state.saved.items.find((i) => i.id === id);
      state.saved.editingNoteId = id;
      state.saved.noteDraft = found?.note || '';
      render();
      return true;
    }

    if (target.dataset.saveNoteId) {
      const id = target.dataset.saveNoteId;
      void updateSavedItemNote(id, state.saved.noteDraft)
        .then(() => {
          state.saved.editingNoteId = null;
          state.saved.noteDraft = '';
          render();
        })
        .catch(() => {
          state.saved.syncError = 'Could not update reflection note.';
          render();
        });
      return true;
    }

    if (target.dataset.deleteSavedId) {
      const id = target.dataset.deleteSavedId;
      void deleteSavedItem(id).catch(() => {
        state.saved.syncError = 'Could not delete item.';
        render();
      });
      return true;
    }

    if (target.dataset.savedRehearseText) {
      onRehearseScript?.(target.dataset.savedRehearseText);
      return true;
    }

    switch (target.dataset.action) {
      case 'google-signin':
        void ensureSignedIn();
        return true;
      case 'google-signout':
        void signOutUser().then(() => {
          state.saved.syncNotice = 'Signed out. Decode, Live, and Express remain ready without login.';
          render();
        });
        return true;
      case 'save-decoded-card':
        if (state.card) {
          const item = buildDecodedCardSavedItem(state.card, state.contextPreset);
          void saveTextItem(item, `card-${state.card.literalWords}`);
        }
        return true;
      case 'toggle-quick-phrase':
        state.saved.quickOpen = !state.saved.quickOpen;
        render();
        return true;
      case 'submit-quick-phrase': {
        const text = state.saved.quickText.trim();
        if (!text) return true;
        const item = {
          kind: state.saved.quickKind,
          contextPreset: normalizePreset(state.contextPreset),
          title: state.saved.quickTitle.trim() || 'Personal Script',
          primaryText: text,
          secondaryText: 'Added directly to Personal Phrasebook',
          patternName: 'Personal Script',
          tags: ['personal'],
          note: '',
        };
        void saveTextItem(item).then((ok) => {
          if (ok) {
            state.saved.quickTitle = '';
            state.saved.quickText = '';
            state.saved.quickOpen = false;
            render();
          }
        });
        return true;
      }
      case 'cancel-note-edit':
        state.saved.editingNoteId = null;
        state.saved.noteDraft = '';
        render();
        return true;
      default:
        return false;
    }
  }

  return { init, bindInputs, handleAction, syncSensoryPrefs };
}
