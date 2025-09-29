// Firebase client-side configuration
import { initializeApp, getApps, FirebaseApp } from 'firebase/app';
import { getFirestore, Firestore, connectFirestoreEmulator } from 'firebase/firestore';
import { getAuth, Auth, connectAuthEmulator } from 'firebase/auth';
import { getStorage, Storage, connectStorageEmulator } from 'firebase/storage';

// Your Firebase configuration (replace with your actual config)
const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID,
};

// Initialize Firebase (client-side)
let app: FirebaseApp;
let db: Firestore;
let auth: Auth;
let storage: Storage;

if (getApps().length === 0) {
  app = initializeApp(firebaseConfig);
} else {
  app = getApps()[0];
}

// Initialize Firestore
db = getFirestore(app);

// Initialize Auth
auth = getAuth(app);

// Initialize Storage
storage = getStorage(app);

// Connect to emulators in development
if (typeof window !== 'undefined' && process.env.NODE_ENV === 'development') {
  // Only run emulator connection on client side and in development
  const connectToEmulators = () => {
    try {
      // Connect to Firestore emulator
      if (process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATOR === 'true') {
        connectFirestoreEmulator(db, 'localhost', 8080);
        connectAuthEmulator(auth, 'http://localhost:9099');
        connectStorageEmulator(storage, 'localhost', 9199);
        console.log('🔧 Connected to Firebase emulators');
      } else {
        console.log('🔥 Connected to Firebase production:', process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID);
      }
    } catch (error) {
      console.log('⚠️ Firebase emulators already connected or not available');
    }
  };

  // Connect to emulators after a brief delay to ensure they're ready
  setTimeout(connectToEmulators, 100);
}

export { app, db, auth, storage };
export default app;