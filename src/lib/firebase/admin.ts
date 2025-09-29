import { initializeApp, cert, getApps, App } from 'firebase-admin/app';
import { getFirestore, Firestore } from 'firebase-admin/firestore';

let app: App | undefined;
let db: Firestore | undefined;
let isInitialized = false;

const initializeFirebaseAdmin = () => {
  // Check if Firebase config is available
  if (!process.env.FIREBASE_ADMIN_KEY || process.env.FIREBASE_ADMIN_KEY === '{}') {
    console.warn('Firebase Admin SDK not configured. Using mock mode for development.');
    return { app: null, db: null };
  }

  console.log('Initializing Firebase Admin SDK...');

  if (getApps().length === 0) {
    try {
      const serviceAccount = JSON.parse(process.env.FIREBASE_ADMIN_KEY);

      // Validate required fields
      if (!serviceAccount.project_id) {
        console.error('Invalid Firebase service account configuration');
        return { app: null, db: null };
      }

      app = initializeApp({
        credential: cert(serviceAccount),
        projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || serviceAccount.project_id,
      });

      db = getFirestore(app);
      isInitialized = true;
    } catch (error) {
      console.error('Failed to initialize Firebase Admin:', error);
      return { app: null, db: null };
    }
  } else {
    app = getApps()[0];
    db = getFirestore(app);
    isInitialized = true;
  }

  return { app, db };
};

export const getFirebaseAdmin = () => {
  if (!isInitialized) {
    return initializeFirebaseAdmin();
  }
  return { app, db };
};

export const adminDb = () => {
  const { db } = getFirebaseAdmin();
  return db;
};

export const isFirebaseConfigured = () => {
  return isInitialized || (process.env.FIREBASE_ADMIN_KEY && process.env.FIREBASE_ADMIN_KEY !== '{}');
};