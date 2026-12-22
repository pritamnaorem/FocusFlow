import { initializeApp, getApps, deleteApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
} from 'firebase/auth';
import { getFirestore, doc, getDoc, setDoc } from 'firebase/firestore';

const FIREBASE_CONFIG_STORAGE_KEY = 'focusflow_firebase_config_v1';

let appInstance = null;
let authInstance = null;
let dbInstance = null;

export function getEnvFirebaseConfig() {
  const apiKey = import.meta.env.VITE_FIREBASE_API_KEY;
  const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID;
  if (!apiKey || !projectId) return null;

  return {
    apiKey,
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || `${projectId}.firebaseapp.com`,
    projectId,
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || '',
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
    appId: import.meta.env.VITE_FIREBASE_APP_ID || '',
  };
}

export function getSavedFirebaseConfig() {
  try {
    const raw = localStorage.getItem(FIREBASE_CONFIG_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.apiKey && parsed?.projectId) return parsed;
    return null;
  } catch {
    return null;
  }
}

export function saveFirebaseConfig(config) {
  if (!config || !config.apiKey || !config.projectId) {
    localStorage.removeItem(FIREBASE_CONFIG_STORAGE_KEY);
    return;
  }
  localStorage.setItem(FIREBASE_CONFIG_STORAGE_KEY, JSON.stringify(config));
}

export function getActiveFirebaseConfig() {
  return getSavedFirebaseConfig() || getEnvFirebaseConfig();
}

export function isFirebaseConfigured() {
  return Boolean(getActiveFirebaseConfig());
}

export async function initFirebase(forceReload = false) {
  const config = getActiveFirebaseConfig();
  if (!config) {
    return { ready: false, auth: null, db: null };
  }

  try {
    if (forceReload && appInstance) {
      await deleteApp(appInstance).catch(() => {});
      appInstance = null;
      authInstance = null;
      dbInstance = null;
    }

    if (!appInstance) {
      const existing = getApps();
      appInstance = existing.length > 0 ? existing[0] : initializeApp(config);
      authInstance = getAuth(appInstance);
      dbInstance = getFirestore(appInstance);
    }

    return { ready: true, auth: authInstance, db: dbInstance };
  } catch (err) {
    console.warn('Firebase initialization warning:', err);
    return { ready: false, auth: null, db: null, error: err.message };
  }
}

export function subscribeAuth(callback) {
  if (!authInstance) return () => {};
  return onAuthStateChanged(authInstance, callback);
}

export async function signInWithGoogle() {
  const { ready, auth } = await initFirebase();
  if (!ready || !auth) throw new Error('Firebase is not configured yet.');
  const provider = new GoogleAuthProvider();
  const res = await signInWithPopup(auth, provider);
  return res.user;
}

export async function signInEmail(email, password) {
  const { ready, auth } = await initFirebase();
  if (!ready || !auth) throw new Error('Firebase is not configured yet.');
  const res = await signInWithEmailAndPassword(auth, email, password);
  return res.user;
}

export async function registerEmail(email, password) {
  const { ready, auth } = await initFirebase();
  if (!ready || !auth) throw new Error('Firebase is not configured yet.');
  const res = await createUserWithEmailAndPassword(auth, email, password);
  return res.user;
}

export async function logoutFirebase() {
  if (authInstance) {
    await signOut(authInstance);
  }
}

export async function loadUserStateFromFirestore(uid) {
  const { ready, db } = await initFirebase();
  if (!ready || !db || !uid) return null;
  const ref = doc(db, 'focusflow_users', uid);
  const snap = await getDoc(ref);
  return snap.exists() ? snap.data() : null;
}

export async function saveUserStateToFirestore(uid, state) {
  const { ready, db } = await initFirebase();
  if (!ready || !db || !uid) return false;
  const ref = doc(db, 'focusflow_users', uid);
  await setDoc(ref, {
    ...state,
    lastUpdated: new Date().toISOString(),
  });
  return true;
}
