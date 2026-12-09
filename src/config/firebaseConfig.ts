/**
 * Firebase só é inicializado com config completa. Em AUTH_MODE=local
 * (homologação local) nenhuma variável VITE_FIREBASE_* é necessária e o
 * app precisa abrir sem tocar no Firebase — initializeApp/getAuth com
 * apiKey vazia lança auth/invalid-api-key e derruba o boot (tela branca).
 */
const REQUIRED = [
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_AUTH_DOMAIN',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_APP_ID',
] as const;

export function hasFirebaseConfig(env: Record<string, unknown>): boolean {
  return REQUIRED.every((key) => typeof env[key] === 'string' && (env[key] as string).trim() !== '');
}
