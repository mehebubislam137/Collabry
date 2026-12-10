/**
 * Typed client-safe runtime configuration sourced exclusively from VITE_* variables.
 * Never reads or exposes private server secrets.
 */
export interface ClientEnvConfig {
  appName: string;
  apiBaseUrl: string;
  wsPath: string;
}

function readMetaEnv(): Partial<Record<'VITE_APP_NAME' | 'VITE_API_BASE_URL' | 'VITE_WS_PATH', string>> {
  try {
    return (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};
  } catch {
    return {};
  }
}

export function resolveClientEnv(
  raw: Partial<Record<'VITE_APP_NAME' | 'VITE_API_BASE_URL' | 'VITE_WS_PATH', string>> = readMetaEnv(),
): ClientEnvConfig {
  const appName = (raw.VITE_APP_NAME || 'COLLABRY').trim() || 'COLLABRY';
  const apiBaseUrl = ((raw.VITE_API_BASE_URL || '/api/v1').trim() || '/api/v1').replace(/\/+$/, '');
  const wsPath = (raw.VITE_WS_PATH || '/socket.io').trim() || '/socket.io';
  return { appName, apiBaseUrl, wsPath };
}

export const clientEnv: ClientEnvConfig = resolveClientEnv();

export function apiUrl(endpointPath: string, env: ClientEnvConfig = clientEnv): string {
  const normalized = endpointPath.startsWith('/') ? endpointPath : `/${endpointPath}`;
  return `${env.apiBaseUrl}${normalized}`;
}
