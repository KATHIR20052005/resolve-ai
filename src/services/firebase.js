import { initializeApp, getApps } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore, doc, getDocFromServer } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import appletConfig from '../../firebase-applet-config.json';
import { getFriendlyFirestoreMessage } from '../utils/errors.js';

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || appletConfig.apiKey,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || appletConfig.authDomain,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || appletConfig.projectId,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || appletConfig.storageBucket,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || appletConfig.messagingSenderId,
  appId: import.meta.env.VITE_FIREBASE_APP_ID || appletConfig.appId,
};

const databaseId = import.meta.env.VITE_FIREBASE_DATABASE_ID || appletConfig.firestoreDatabaseId;

export const isFirebaseConfigured = Boolean(config.apiKey && config.projectId && config.appId);

const app = getApps().length === 0 ? initializeApp(config) : getApps()[0];
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

// CRITICAL: Pass explicit firestoreDatabaseId for AI Studio Enterprise Firestore
export const db = databaseId ? getFirestore(app, databaseId) : getFirestore(app);
export const storage = getStorage(app);

export const OperationType = {
  CREATE: 'create',
  UPDATE: 'update',
  DELETE: 'delete',
  LIST: 'list',
  GET: 'get',
  WRITE: 'write',
};

export function handleFirestoreError(error, operationType, path) {
  const friendlyMessage = getFriendlyFirestoreMessage(error, operationType);
  const code = error?.code || 'unknown';
  if (import.meta.env.DEV) {
    console.error('Firestore operation failed:', {
      code,
      operationType,
      path,
      signedIn: Boolean(auth.currentUser),
      emailVerified: Boolean(auth.currentUser?.emailVerified),
      message: error instanceof Error ? error.message : String(error),
    });
  }
  const wrapped = new Error(friendlyMessage);
  wrapped.name = 'FirestoreOperationError';
  wrapped.code = code;
  wrapped.operationType = operationType;
  wrapped.path = path;
  wrapped.userMessage = friendlyMessage;
  throw wrapped;
}

export async function testConnection() {
  if (!isFirebaseConfigured) return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Unable to connect to Firestore. Check your Firebase configuration.');
    }
  }
}
