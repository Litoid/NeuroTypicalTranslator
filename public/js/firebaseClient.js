// made by alienGraphs | Firebase Web SDK (Auth + Firestore Enterprise) client and structured error handler

const SDK_VERSION = '11.6.0';
const SDK_BASE = `https://www.gstatic.com/firebasejs/${SDK_VERSION}`;

// ===== ERROR TYPES =====
export const OperationType = Object.freeze({
  CREATE: 'create',
  UPDATE: 'update',
  DELETE: 'delete',
  LIST: 'list',
  GET: 'get',
  WRITE: 'write',
});

let sdk = null;
let app = null;
let auth = null;
let db = null;
let initPromise = null;

// ===== STRUCTURED FIRESTORE ERROR HANDLER =====
export function handleFirestoreError(error, operationType, path) {
  const u = auth?.currentUser || null;
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: u?.uid || null,
      email: u?.email || null,
      emailVerified: u?.emailVerified ?? null,
      isAnonymous: u?.isAnonymous ?? null,
      tenantId: u?.tenantId || null,
      providerInfo:
        u?.providerData?.map((p) => ({
          providerId: p.providerId,
          email: p.email,
        })) || [],
    },
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// ===== INITIALIZATION =====
export function isEmbeddedPreview() {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function getStandaloneSignInUrl() {
  const url = new URL(window.location.href);
  if (url.hostname === '127.0.0.1') {
    url.hostname = 'localhost';
  }
  return url.toString();
}

export async function initFirebaseClient() {
  if (initPromise) return initPromise;
  initPromise = (async () => {
    const res = await fetch('/api/firebase-config', { cache: 'no-store' });
    if (!res.ok) return { configured: false };
    const payload = await res.json();
    if (!payload?.configured || !payload?.config?.apiKey) {
      return { configured: false };
    }

    const [appMod, authMod, fsMod] = await Promise.all([
      import(`${SDK_BASE}/firebase-app.js`),
      import(`${SDK_BASE}/firebase-auth.js`),
      import(`${SDK_BASE}/firebase-firestore.js`),
    ]);

    sdk = { appMod, authMod, fsMod };
    app = appMod.initializeApp(payload.config);
    auth = authMod.getAuth(app);
    db = fsMod.getFirestore(app, payload.config.firestoreDatabaseId);
    return { configured: true, auth, db, sdk };
  })().catch((err) => {
    initPromise = null;
    return { configured: false, error: err?.message || 'Firebase unavailable' };
  });
  return initPromise;
}

// ===== AUTH HELPERS =====
export function subscribeAuthState(callback) {
  if (!sdk || !auth) return () => {};
  return sdk.authMod.onAuthStateChanged(auth, callback);
}

export async function signInWithGoogle() {
  const ready = await initFirebaseClient();
  if (!ready.configured || !auth || !sdk) {
    throw Object.assign(new Error('Cloud sync is not configured on this server yet.'), {
      code: 'auth/not-configured',
    });
  }

  const standaloneUrl = new URL(window.location.href);
  if (standaloneUrl.hostname === '127.0.0.1') {
    standaloneUrl.hostname = 'localhost';
    window.location.replace(standaloneUrl.toString());
    return null;
  }

  const provider = new sdk.authMod.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await sdk.authMod.signInWithPopup(auth, provider);
  return cred.user;
}

export async function signOutUser() {
  if (!sdk || !auth) return;
  await sdk.authMod.signOut(auth);
}

export function getCurrentUser() {
  return auth?.currentUser || null;
}

// ===== FIRESTORE USER PREFERENCES =====
export async function loadUserPreferences(uid) {
  if (!db || !sdk || !uid) return null;
  const path = `users/${uid}`;
  try {
    const snap = await sdk.fsMod.getDoc(sdk.fsMod.doc(db, 'users', uid));
    return snap.exists() ? snap.data() : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function saveUserPreferences(uid, prefs) {
  if (!db || !sdk || !uid) return;
  const path = `users/${uid}`;
  const docData = {
    uid,
    displayName: String(prefs.displayName || '').slice(0, 100),
    calmMode: Boolean(prefs.calmMode),
    darkMode: Boolean(prefs.darkMode),
    thinkingDepth: prefs.thinkingDepth === 'medium' ? 'medium' : 'low',
    updatedAt: sdk.fsMod.serverTimestamp(),
  };
  try {
    await sdk.fsMod.setDoc(sdk.fsMod.doc(db, 'users', uid), docData);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

// ===== FIRESTORE SAVED ITEMS (TEXT-ONLY) =====
export function subscribeSavedItems(uid, onData, onError) {
  if (!db || !sdk || !uid) return () => {};
  const { collection, query, where, limit, onSnapshot } = sdk.fsMod;
  const q = query(collection(db, 'savedItems'), where('ownerId', '==', uid), limit(100));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => {
        const data = d.data();
        const createdMs = data.createdAt?.toMillis ? data.createdAt.toMillis() : Date.now();
        return { id: d.id, ...data, createdMs };
      });
      items.sort((a, b) => b.createdMs - a.createdMs);
      onData(items);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, 'savedItems');
      } catch (wrapped) {
        if (onError) onError(wrapped);
      }
    },
  );
}

export async function createSavedItem(uid, item) {
  if (!db || !sdk || !uid) return null;
  const { collection, addDoc, serverTimestamp } = sdk.fsMod;
  const payload = {
    ownerId: uid,
    kind: item.kind,
    contextPreset: item.contextPreset,
    title: String(item.title || '').trim().slice(0, 200),
    primaryText: String(item.primaryText || '').trim().slice(0, 1200),
    secondaryText: String(item.secondaryText || '').trim().slice(0, 1200),
    patternName: String(item.patternName || '').trim().slice(0, 120),
    tags: Array.isArray(item.tags)
      ? item.tags.map((t) => String(t).trim().slice(0, 40)).filter(Boolean).slice(0, 8)
      : [],
    note: String(item.note || '').trim().slice(0, 600),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    const ref = await addDoc(collection(db, 'savedItems'), payload);
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'savedItems');
  }
}

export async function updateSavedItemNote(itemId, note) {
  if (!db || !sdk || !itemId) return;
  const path = `savedItems/${itemId}`;
  try {
    await sdk.fsMod.updateDoc(sdk.fsMod.doc(db, 'savedItems', itemId), {
      note: String(note || '').trim().slice(0, 600),
      updatedAt: sdk.fsMod.serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteSavedItem(itemId) {
  if (!db || !sdk || !itemId) return;
  const path = `savedItems/${itemId}`;
  try {
    await sdk.fsMod.deleteDoc(sdk.fsMod.doc(db, 'savedItems', itemId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
