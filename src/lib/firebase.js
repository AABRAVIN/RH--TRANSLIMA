import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FB_API_KEY,
  authDomain: import.meta.env.VITE_FB_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FB_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FB_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FB_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FB_APP_ID,
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export default app;

// O Firestore pesa ~300KB e não é necessário para abrir a primeira tela.
// Carregamos ele sob demanda — a primeira carga fica bem mais rápida.
let firestoreApi = null;

export async function getFirestoreApi() {
  if (!firestoreApi) {
    const mod = await import("firebase/firestore");
    firestoreApi = { db: mod.getFirestore(app), ...mod };
  }
  return firestoreApi;
}
