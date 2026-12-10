/**
 * Base da API. Sem VITE_API_BASE_URL (clone limpo / homologação local),
 * o padrão é o backend local — nunca um backend de produção do produto
 * original. O script de homologação também grava o .env do frontend.
 */
export function resolveApiBaseUrl(env: Record<string, unknown>): string {
  const value = env?.VITE_API_BASE_URL;
  if (typeof value === 'string' && value.trim() !== '') {
    return value.trim().replace(/\/+$/, '');
  }
  return 'http://localhost:3000';
}
