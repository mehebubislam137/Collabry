# COLLABRY Mobile App Shell (`apps/mobile`)

**Status:** `REQUIRES CONFIGURATION` (Expo / React Native runtime cannot execute native iOS/Android simulators inside the AI Studio Linux sandbox — see `/docs/PROJECT_STATE.md`).

## Approved Mobile Stack
- React Native + Expo + TypeScript
- `expo-secure-store` for encrypted session/bearer token storage (never AsyncStorage for auth tokens)
- `socket.io-client` for real-time personal & project chat/presence
- `@livekit/react-native` for Domain 10 audio/video calls (when `LIVEKIT_*` is configured)
- `expo-notifications` for push notifications (Domain 11)

## Local Setup Steps (Outside Sandbox)
1. `cd apps/mobile`
2. Initialize Expo dependencies: `npx expo install expo react-native expo-secure-store socket.io-client expo-notifications`
3. Set `EXPO_PUBLIC_API_BASE_URL` to your deployed COLLABRY `/api/v1` origin.
4. Run `npx expo start`.
