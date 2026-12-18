# Try without installing: iOS App Clip and the Android path

## What exists in this repo

| Piece | Where |
| --- | --- |
| Native SwiftUI App Clip target (no React Native, no pods) | `targets/clip/` (generated into Xcode at prebuild by `@bacons/apple-targets`) |
| Clip bundle id | `com.learnrithm.learnrithmai.Clip` |
| Associated domain on app and clip | `appclips:app.learnrithm.com` (`app.json`, `targets/clip/expo-target.config.js`) |
| Hand-off reader in the full app | `src/lib/appClip/handoff.ts`, called from `src/app/_layout.tsx` |

### The clip

One invocation URL for now:

- `https://app.learnrithm.com/try?subject=Biology` - starts the quiz straight away. Optional `&level=`. Without
  `subject`, Kito asks for one first.

The clip is **not** tied to community redeem links. `https://app.learnrithm.com/redeem/<code>` stays a normal web
page (unchanged), is not registered as an App Clip experience, and the clip ignores any code in its URL. More
invocations (join a live quiz, challenge a friend) are planned as a follow-up.

It fetches 5 questions from `GET https://backend.learnrithm.com/api/v2/quiz/onboarding-sample?subject=...&count=5`,
shows right/wrong and the explanation after each answer, then the score and Apple's
"get the full app" card (`SKOverlay.AppClipConfiguration`).

### Hand-off to the full app

The clip writes one JSON string to the shared App Group
`group.com.learnrithm.learnrithmai.widgets`, key `appClipHandoff`:

```json
{ "v": 1, "ts": 1766000000000,
  "quiz": { "subject": "Biology",
            "answers": [{ "id": "…", "question": "…", "options": ["…"], "correctAnswer": 1, "userAnswer": 2, "explanation": "…" }] } }
```

On launch the app reads and deletes it (`runAppClipHandoff`): the quiz goes into the onboarding carry-over
(`src/services/onboardingQuizCarryOver.ts`) and is saved to quiz history after sign-up (immediately for someone
already signed in). Nothing else is handed over.

### Separate from the clip: the app's own redeem links

`src/app/redeem/[code].tsx` and AppsFlyer `learnrithm://redeem/<code>` deep links (`src/services/deepLinkRouter.ts`)
belong to the full app only. The code is kept in AsyncStorage (`lr_pending_redeem_code`, 30 days) and, once signed
in, redeemed with `POST /subscriptions/redeem-community-code { code }` - the endpoint the web redeem page uses.
One request at a time; the code is dropped on success or a definite refusal and kept on network/5xx/401 errors.

## What the owner has to do

### 1. Apple Developer / App Store Connect

1. Identifiers: register App ID `com.learnrithm.learnrithmai.Clip` (EAS does this when it creates credentials) with
   **Associated Domains**, **App Groups** (`group.com.learnrithm.learnrithmai.widgets`) and **On Demand Install Capable**.
   The parent App ID needs Associated Domains too.
2. Build and upload the app as usual. The clip ships inside the app binary; there is no separate upload.
3. App Store Connect > the app version > **App Clip**: header image (1800x1200), subtitle (max 56 characters),
   action "Open". This is the default App Clip experience and also gives the default link
   `https://appclip.apple.com/id?p=com.learnrithm.learnrithmai.Clip`.
4. **Advanced App Clip Experiences** (needed for QR codes and App Clip Codes that point at our own domain): add
   `https://app.learnrithm.com/try` only. Do not add `/redeem`.
5. Test before release with TestFlight > App Clip > add the invocation URL, or on a device with
   Settings > Developer > Local Experiences.

### 2. Web (`Learnrithm-Ai-Teacher-frontend`) - not changed here

**a. AASA.** `src/app/.well-known/apple-app-site-association/route.ts` already serves `applinks`. It must also
serve `appclips`, and should list `/try` so an installed app opens it itself. The redeem page is left exactly as it is. Full body
(`<TEAM_ID>` = `APPLE_TEAM_ID`, which must be set - today the route serves a placeholder until it is):

```json
{
  "applinks": {
    "apps": [],
    "details": [
      {
        "appID": "<TEAM_ID>.com.learnrithm.learnrithmai",
        "paths": ["/assignments/*", "/course/detail/*", "/try", "/try/*"]
      }
    ]
  },
  "appclips": {
    "apps": ["<TEAM_ID>.com.learnrithm.learnrithmai.Clip"]
  }
}
```

Served at `https://app.learnrithm.com/.well-known/apple-app-site-association`, `Content-Type: application/json`,
HTTPS, no redirect. Apple's CDN caches it; allow up to a day after a change.

**b. Smart App Banner** on the `/try` page only (never on the redeem page). The root layout sets
`itunes: { appId: '6764579820' }`; the `/try` layout needs the App Clip form of the same tag instead:

```html
<meta name="apple-itunes-app"
      content="app-id=6764579820, app-clip-bundle-id=com.learnrithm.learnrithmai.Clip, app-clip-display=card" />
```

In the `/try` route's layout that is `other: { 'apple-itunes-app': 'app-id=6764579820, app-clip-bundle-id=com.learnrithm.learnrithmai.Clip, app-clip-display=card' }`
with `itunes` left out for that route so the tag is not emitted twice.

**c. A `/try` page** does not exist on the web yet. It is the fallback for Android, desktop and older iOS, so it
should run the same 5-question demo (same endpoint) or redirect to sign-up.

## Android

Google Play Instant was shut down in December 2025: instant apps can no longer be published and the Play services
Instant APIs no longer work. There is nothing to build. The replacement is:

1. The web `/try` page (once added) is the try-before-install experience.
2. Its "Get the app" button on Android should be an AppsFlyer OneLink, so the install is attributed.

Independently of all this, the full app understands `learnrithm://redeem/<code>` (also as an AppsFlyer deferred deep
link) and has a `/redeem/[code]` route; the web redeem page itself is not changed and nothing here requires it to be.

The Play Install Referrer was not used: the project has no install-referrer module (`expo-application` is not
installed) and AppsFlyer already delivers the same payload.

## Limits worth knowing

- Size (uncompressed, after thinning): 15 MB for every invocation including QR, NFC and App Clip Codes; up to
  100 MB only when the clip is iOS 17+ and reached digitally (web, Messages, Spotlight) or through the demo link.
  This clip is a few hundred KB of Swift, so every invocation is available.
- App Clips cannot use ad frameworks' tracking (no ATT/IDFA), background work, or most personal-data frameworks.
  Sign in with Apple, StoreKit and Apple Pay are allowed; notifications are limited to 8 hours after launch (off here).
- The clip's own storage is deleted when the full app is installed. Only the App Group survives, which is why the
  hand-off lives there.
