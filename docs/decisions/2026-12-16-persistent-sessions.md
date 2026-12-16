# Persistent sessions

16 December 2026 · Accepted by the product owner

## Decision

Collectors stay signed in across reloads and restarts. The Supabase client stores the session in `localStorage` on the web and in AsyncStorage on phones. **Sign out** removes it. This replaces the earlier in-memory sessions, where a reload returned to guest mode.

## Trade-offs

- Users expect a professional app to keep them signed in. Losing the session on every reload made chat and trades impractical.
- A script injected into the page could read a token from `localStorage`. Mitigations: no third-party scripts, a strict Content Security Policy on hosting, short-lived access tokens with refresh rotation, and server-side checks on every RPC.
- Anyone with access to an unlocked shared device stays signed in. Collectors should sign out on shared devices. Encrypted native storage (SecureStore) is a later improvement for phones.
