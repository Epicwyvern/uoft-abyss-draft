import type { FirebaseOptions } from 'firebase/app';

/**
 * The Firebase web app config (Firebase console → Project settings → Your apps → Web app).
 * Project: uoft-spiral-abyss-draft, Realtime Database in us-central1.
 * The config is public by design; the security rules in database.rules.json and the per-match
 * secret keys do the protecting.
 *
 * Set this to null to fall back to same-browser test mode (localRelay.ts).
 */
export const firebaseConfig: FirebaseOptions | null = {
  apiKey: 'AIzaSyCX-2f0O06hDdlgEVMc8K_tkUCYqoWtBzo',
  authDomain: 'uoft-spiral-abyss-draft.firebaseapp.com',
  databaseURL: 'https://uoft-spiral-abyss-draft-default-rtdb.firebaseio.com',
  projectId: 'uoft-spiral-abyss-draft',
  storageBucket: 'uoft-spiral-abyss-draft.firebasestorage.app',
  messagingSenderId: '356315279831',
  appId: '1:356315279831:web:bcc1896fb34dc5de265b92',
};
