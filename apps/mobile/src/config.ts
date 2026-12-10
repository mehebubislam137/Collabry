export interface MobileClientConfig {
  readonly apiBaseUrl: string;
  readonly socketPath: string;
  readonly tokenStorageEngine: 'expo-secure-store';
  readonly supportsLiveKit: boolean;
  readonly pushNotificationChannel: 'expo-notifications';
}

export interface MobileSecureTokenStore {
  getAccessToken(): Promise<string | null>;
  setAccessToken(token: string): Promise<void>;
  clearTokens(): Promise<void>;
}

export function createMobileClientConfig(apiOrigin: string, liveKitEnabled = false): MobileClientConfig {
  const normalized = apiOrigin.replace(/\/+$/, '');
  return {
    apiBaseUrl: `${normalized}/api/v1`,
    socketPath: '/socket.io',
    tokenStorageEngine: 'expo-secure-store',
    supportsLiveKit: liveKitEnabled,
    pushNotificationChannel: 'expo-notifications',
  };
}
