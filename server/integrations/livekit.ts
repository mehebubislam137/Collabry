import type { ServerConfig } from '../config.ts';

export interface CallTokenRequest {
  roomId: string;
  scopeType: 'PERSONAL' | 'PROJECT_GROUP';
  mediaMode: 'AUDIO' | 'VIDEO';
  participantName: string;
}

export type CallTokenResponse =
  | {
      configured: false;
      status: 'REQUIRES_CONFIGURATION';
      code: 'CONFIGURATION_REQUIRED';
      requiredEnv: string[];
      message: string;
    }
  | {
      configured: true;
      status: 'CONFIGURED';
      roomName: string;
      livekitUrl: string;
      expiresInSeconds: number;
    };

export interface LiveKitProvider {
  readonly configured: boolean;
  issueCallSessionDescriptor(req: CallTokenRequest): CallTokenResponse;
}

export function createLiveKitProvider(config: ServerConfig): LiveKitProvider {
  const configured = Boolean(config.LIVEKIT_URL && config.LIVEKIT_API_KEY && config.LIVEKIT_API_SECRET);

  return {
    configured,
    issueCallSessionDescriptor(req) {
      if (!configured || !config.LIVEKIT_URL) {
        return {
          configured: false,
          status: 'REQUIRES_CONFIGURATION',
          code: 'CONFIGURATION_REQUIRED',
          requiredEnv: ['LIVEKIT_URL', 'LIVEKIT_API_KEY', 'LIVEKIT_API_SECRET'],
          message:
            'LiveKit media credentials (LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET) are not configured in this environment. Call metadata logging and local preview remain available.',
        };
      }

      return {
        configured: true,
        status: 'CONFIGURED',
        roomName: `collabry_${req.scopeType.toLowerCase()}_${req.roomId}`,
        livekitUrl: config.LIVEKIT_URL,
        expiresInSeconds: 900,
      };
    },
  };
}
