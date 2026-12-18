# Try without installing: iOS App Clip and the Android path

## What exists in this repo

| Piece | Where |
| --- | --- |
| Native SwiftUI App Clip target (no React Native, no pods) | `targets/clip/` (generated into Xcode at prebuild by `@bacons/apple-targets`) |
| Clip bundle id | `com.learnrithm.learnrithmai.Clip` |
| Associated domain on app and clip | `appclips:app.learnrithm.com` (`app.json`, `targets/clip/expo-target.config.js`) |
| Hand-off reader in the full app | `src/lib/appClip/handoff.ts`, called from `src/app/_layout.tsx` |

### The clip

Three invocation URLs, routed by path (`ClipInvocation.parse` in `targets/clip/ClipModel.swift`):

| URL | What the clip does |
| --- | --- |
| `https://app.learnrithm.com/try?subject=Biology` | 5-question demo straight away (optional `&level=`). Without `subject`, Kito asks for one first. |
| `https://app.learnrithm.com/live/<code>` | Join a host's live quiz: nickname, play, rank on the leaderboard. |
| `https://app.learnrithm.com/challenge/<id>` | A friend's challenge: nickname, the same questions, then "You 7/10 vs Ada 8/10". |

The clip is **not** tied to community redeem links. `https://app.learnrithm.com/redeem/<code>` stays a normal web
page (unchanged), is not registered as an App Clip experience, and the clip ignores any code in its URL.

Every flow ends on the score with Apple's "get the full app" card (`SKOverlay.AppClipConfiguration`).

Backend calls (all public, per-IP rate limited, no account):

- Demo: `GET /api/v2/quiz/onboarding-sample?subject=...&count=5`.
- Live: `GET /quiz/live/<code>` (title, host first name, question count, `state`, `guestsAllowed`),
  `POST /quiz/live/<code>/join { nickname }` gives `{ guestId, guestToken }`, `GET /quiz/live/<code>/questions`
  (no answer key), `POST /quiz/live/<code>/answer { guestToken, questionIndex, selectedIndex }` (graded, first answer
  counts), `GET /quiz/live/<code>/leaderboard?guestToken=...`.
- Challenge: `GET /quiz/challenges/<id>` (questions without answers, challenger first name and score),
  `POST /quiz/challenges/<id>/attempt { nickname, answers[] }` (score, per-question answers, rank). The challenger
  gets a push for each attempt.

**Guests or accounts only.** The host screen in the app (Group quiz, after "Create") has an "Allow guests" switch,
on by default. Off ("Accounts only") makes the join endpoint refuse guests: the clip then says so and shows the app
card, and the web page offers "Create free account" and "Open in the app". Signed-in app users are never affected.

### Where the links come from in the full app

- **Live quiz host screen** (`src/app/quiz/group/index.tsx`): a QR code and the plain link
  `https://app.learnrithm.com/live/<code>` (tap to copy; "Share" sends the same link). The QR is drawn by the in-repo
  encoder `src/lib/qr/qrMatrix.ts` with `react-native-svg`; no QR dependency was added.
- **Quiz result screen** (`src/app/quiz-result/[resultId].tsx`): "Challenge a friend" creates the challenge
  (`POST /quiz/challenges { quizResultId }`) and opens the share sheet with `https://app.learnrithm.com/challenge/<id>`.
- **Someone who already has the app** opens the same links in the app: `src/app/live/[code].tsx` goes into the
  normal live quiz player, `src/app/challenge/[id].tsx` plays the challenge and saves it to quiz history,
  `src/app/try.tsx` goes to the quiz screen. `learnrithm://live/<code>` and `learnrithm://challenge/<id>` work too.

### Hand-off to the full app

The clip writes one JSON string to the shared App Group
`group.com.learnrithm.learnrithmai.widgets`, key `appClipHandoff`:

```json
{ "v": 1, "ts": 1766000000000,
  "quiz": { "subject": "Biology",
            "answers": [{ "id": "…", "question": "…", "options": ["…"], "correctAnswer": 1, "userAnswer": 2, "explanation": "…" }] } }
```

After a live quiz or a challenge the payload also carries where the quiz came from:

```json
"source": { "kind": "challenge", "id": "<challenge id>", "nickname": "Bo",
            "opponentName": "Ada", "opponentScore": 8, "score": 7, "total": 10 }
```

(`"kind": "live"` with the session code as `id` for a live quiz; no `source` for the `/try` demo.)

On launch the app reads and deletes it (`runAppClipHandoff`): the quiz goes into the onboarding carry-over
(`src/services/onboardingQuizCarryOver.ts`) and is saved to quiz history after sign-up (immediately for someone
already signed in). After a challenge, once signed in, the app asks "Rematch with Ada?" and opens
`/challenge/<id>`. Nothing else is handed over.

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
4. **Advanced App Clip Experiences** (needed for QR codes, NFC and App Clip Codes that point at our own domain,
   and for the card to show our own title and image per link). App Store Connect > the app > App Clip >
   Advanced App Clip Experiences > "+". Add three, each with its own header image (1800x1200), title (max 30
   characters), subtitle (max 56) and action:

   | App Clip experience URL | Title | Subtitle | Action |
   | --- | --- | --- | --- |
   | `https://app.learnrithm.com/try` | Try Learnrithm | 5 quick questions on any subject | Open |
   | `https://app.learnrithm.com/live` | Join the live quiz | Play with a nickname, no sign-up | Play |
   | `https://app.learnrithm.com/challenge` | Quiz challenge | Same questions. Beat your friend's score | Play |

   Apple matches by URL prefix, so `/live` covers every `/live/<code>` and `/challenge` every `/challenge/<id>`;
   never register individual codes. Do not add `/redeem`. Leave "Associate with a place" off for all three.
5. Test before release with TestFlight > App Clip > add each invocation URL (`/try?subject=Biology`, a real
   `/live/<code>` from a session you created, a real `/challenge/<id>` from "Challenge a friend"), or on a device
   with Settings > Developer > Local Experiences.
6. The backend branch with the `/quiz/live/*` and `/quiz/challenges/*` endpoints and the web branch with the
   pages and the AASA change must be deployed before the build that contains this clip is released.

### 2. Web (`Learnrithm-Ai-Teacher-frontend`, branch `claude/clip-growth`)

Done on that branch; it has to be deployed:

- **AASA** (`src/app/.well-known/apple-app-site-association/route.ts`): `appclips.apps` =
  `<TEAM_ID>.com.learnrithm.learnrithmai.Clip`, and `applinks` paths `/try`, `/try/*`, `/live/*`, `/challenge/*`
  next to the existing ones, so an installed app opens these links itself. Team id is `APPLE_TEAM_ID`, falling back
  to `NHDHS98R56`. `/redeem` is in neither list. Apple's CDN caches the file; allow up to a day after deploy.
- **Pages** `/try`, `/live/[code]`, `/challenge/[id]`: the same flows in the browser (the App Clip's required web
  fallback, and the whole experience on Android and desktop), ending with "Get the app" (both stores) and
  "Create free account". Public in `src/middleware.ts`.
- **Smart App Banner, App Clip form**, on those three routes only (never on the redeem page):

```html
<meta name="apple-itunes-app"
      content="app-id=6764579820, app-clip-bundle-id=com.learnrithm.learnrithmai.Clip, app-clip-display=card" />
```

## Android

Google Play Instant was shut down in December 2025: instant apps can no longer be published and the Play services
Instant APIs no longer work. There is nothing to build. The replacement is:

1. The web pages `/try`, `/live/<code>` and `/challenge/<id>` are the no-install experience.
2. Their "Get the app" button links to the Play listing; swapping it for an AppsFlyer OneLink would attribute the
   install. The Android app's existing App Link filter for `app.learnrithm.com` already opens `/live/<code>` and
   `/challenge/<id>` in the installed app.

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
