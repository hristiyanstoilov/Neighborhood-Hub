# Neighborhood Hub — Mobile App

React Native + Expo 54 app for Android and iOS.

## Prerequisites

- Node.js 20+
- Expo CLI: `npm install -g expo-cli`
- Expo Go app on your phone (for development)

## Setup

```bash
cd packages/mobile
npm install --legacy-peer-deps   # required — react-native peer constraints
cp .env.example .env.local
```

Set in `.env.local`:
```
EXPO_PUBLIC_API_URL=http://localhost:3000   # local Next.js dev server
```

## Running

```bash
npm run dev:mobile           # from repo root
# or from packages/mobile:
npx expo start
```

Scan the QR code with Expo Go on your device.

## Screen Structure

```
app/
├── (auth)/                  # Unauthenticated screens
│   ├── login.tsx
│   └── register.tsx
└── (app)/                   # Authenticated screens (guarded by auth context)
    ├── _layout.tsx          # Tab navigator
    ├── index.tsx            # Home / feed
    ├── skills/
    │   ├── index.tsx        # Skills listing
    │   ├── [id].tsx         # Skill detail + endorse + request
    │   └── new.tsx          # Create skill
    ├── tools/
    │   ├── index.tsx        # Tools listing
    │   └── [id].tsx         # Tool detail + reserve
    ├── events/
    │   ├── index.tsx        # Events listing
    │   └── [id].tsx         # Event detail + RSVP
    ├── drives/
    │   ├── index.tsx        # Community drives listing
    │   └── [id].tsx         # Drive detail + pledge
    ├── food/
    │   ├── index.tsx        # Food shares listing
    │   └── [id].tsx         # Food detail + reserve
    ├── radar.tsx            # Neighborhood map (react-native-maps)
    ├── profile/
    │   ├── index.tsx        # Own profile
    │   ├── edit.tsx         # Edit profile
    │   └── achievements.tsx # Badges + stats
    ├── my-requests.tsx      # Skill requests (sent + received)
    ├── my-reservations.tsx  # Tool + food reservations
    ├── notifications.tsx    # In-app notifications
    ├── leaderboard.tsx      # Points leaderboard
    └── chat/
        ├── index.tsx        # Conversation list
        └── [id].tsx         # DM thread
```

## Auth Context

`contexts/auth.tsx` — wraps the entire app. Provides:

```typescript
const { user, login, logout, register, isLoading } = useAuth()
```

- Tokens stored in **Expo SecureStore** (`access_token`, `refresh_token`)
- Auto-refresh: `apiFetch` in `lib/api.ts` catches 401, calls `/api/auth/refresh`, retries
- `register(name, email, password, ageConfirmed)` — `ageConfirmed` must come from the UI checkbox, never hardcoded

## API Client

`lib/api.ts` exports `apiFetch(path, options)`:
- Automatically sets `Authorization: Bearer <token>` header
- Skips `Content-Type` for `FormData` bodies (multipart boundary set by fetch)
- On 401: refreshes token and retries once
- Base URL: `EXPO_PUBLIC_API_URL`

## Key Rules

- Use `asset.mimeType` from `expo-image-picker` — never hardcode `'image/jpeg'`
- Use `FlatList` for lists with pagination, `ScrollView` for detail pages
- Use Expo Router for navigation — no manual `navigation.navigate()` where `<Link>` works
- All colors use `mobileTheme` tokens — no hardcoded hex values
- Safe area handled by `AppScreen` wrapper component — do not add manual padding for notch
- `pinColor` on `<Marker>` only works on iOS. For cross-platform colors use a custom `<View>` child inside `<Marker>`
- Mobile error codes must match server exactly — grep the API route before naming client error keys
- `npm install` always requires `--legacy-peer-deps`

## Type Checking

```bash
npm run typecheck:mobile     # from repo root
# or:
cd packages/mobile && npx tsc --noEmit
```

## Environment Variables

| Variable | Description |
|----------|-------------|
| `EXPO_PUBLIC_API_URL` | Base URL for Next.js API (no trailing slash) |
