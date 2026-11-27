import { getApp, getApps, initializeApp } from "firebase/app";
import { getAuth, initializeAuth, inMemoryPersistence } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyCVoo1DP8Lh9rdj_CTQ3R6rMU2owx-sO0w",
  authDomain: "teacherhub-642d9.firebaseapp.com",
  projectId: "teacherhub-642d9",
  storageBucket: "teacherhub-642d9.firebasestorage.app",
  messagingSenderId: "955560221997",
  appId: "1:955560221997:web:10f385ed3283b622f007a4",
  measurementId: "G-D1X4XEY05V",
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
// First phase: require sign-in after a full app restart. No passwords are saved.
export const auth = (() => {
  try {
    return initializeAuth(app, { persistence: inMemoryPersistence });
  } catch (error) {
    if ((error as { code?: string }).code === "auth/already-initialized")
      return getAuth(app);
    throw error;
  }
})();
export const db = getFirestore(app);
