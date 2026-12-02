# Campus Gist

An anonymous, Jodel-inspired campus confessions Progressive Web App (PWA) built with React, TypeScript, Tailwind CSS, and Firebase.

Created by **Paul Kissi Frimpong**.

---

## Features

- **Anonymous Confessions Feed** — Post campus thoughts in 6 Jodel-style color cards while keeping your account identity completely hidden from other users.
- **Per-Thread Anonymous Handles** — Replies automatically assign thread-scoped handles (`OJ` for the original poster, `#1`, `#2`, etc. for commenters) that reset on every thread.
- **Community Voting & Auto-Moderation** — Upvote and downvote confessions and replies. Posts reaching `-5` score automatically hide from the live feed; flagged posts blur behind a safety veil.
- **Emoji Reactions & Anonymous Polls** — React quickly with campus emojis or attach up to 4 anonymous poll options with live percentage breakdowns.
- **24-Hour Late Night Mode** — Toggle ephemeral confessions that automatically expire from the live feed after 24 hours.
- **Question of the Day** — Daily rotating campus prompts with real-time answer counts and admin override support.
- **Saveable Confession Cards** — Export any confession as a shareable `1080×1350` PNG image card.
- **Automatic Device Location** — Uses the browser's Geolocation API to tag confessions with your local area automatically.
- **Karma & Pinned Threads** — Earn karma for posting (`+10`), replying (`+5`), and voting (`+2`), track your private post history, and bookmark threads to your Pinned tab.
- **True Black Dark Mode** — Switch seamlessly between light mode and pure black / neutral charcoal dark mode.
- **Installable PWA** — Installable directly on Android, iPhone (Safari), and desktop browsers with offline status detection and service worker caching.
- **Admin Moderation Dashboard** — Dedicated admin view to publish or reset Today's Question of the Day, hide/restore posts, permanently delete individual posts, or bulk-clear filtered posts.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide Icons
- **Backend & Persistence:** Firebase Authentication (Google Sign-In) & Cloud Firestore
- **PWA:** `vite-plugin-pwa` (Workbox service worker, Web App Manifest, adaptive/maskable icons)
- **Security Rules Validation:** `@firebase/eslint-plugin-security-rules`

---

## Getting Started

### Prerequisites

- Node.js `20+` (recommended `22+`)
- npm `10+`
- A Firebase project with **Google Authentication** and **Cloud Firestore** enabled

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Firebase

Provide your Firebase web app configuration in `firebase-applet-config.json` at the project root:

```json
{
  "apiKey": "YOUR_FIREBASE_API_KEY",
  "authDomain": "YOUR_PROJECT.firebaseapp.com",
  "projectId": "YOUR_PROJECT_ID",
  "storageBucket": "YOUR_PROJECT.firebasestorage.app",
  "messagingSenderId": "YOUR_MESSAGING_SENDER_ID",
  "appId": "YOUR_APP_ID",
  "firestoreDatabaseId": "(default)"
}
```

Deploy the included Firestore security rules (`firestore.rules`) to your Firebase project before inviting users:

```bash
firebase deploy --only firestore:rules
```

To configure the admin account email, update `ADMIN_EMAIL` in `src/types.ts` and the matching admin check in `firestore.rules`.

### 3. Run Locally

```bash
npm run dev
```

The app runs at `http://localhost:3000`.

---

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite development server on port 3000 |
| `npm run build` | Build the production bundle and PWA service worker into `dist/` |
| `npm run preview` | Preview the production build locally |
| `npm run lint` | Run TypeScript type-checking (`tsc --noEmit`) |
| `npx eslint firestore.rules` | Lint Cloud Firestore security rules |

---

## Project Structure

```text
├── public/                     # PWA icons, manifest assets, and static media
├── src/
│   ├── components/
│   │   ├── AuthLanding.tsx     # Full-bleed campus login screen
│   │   ├── ComposeModal.tsx    # Confession, poll, color & 24h ephemeral composer
│   │   ├── ConfessionCard.tsx  # Jodel-style colored card with voting, reactions & export
│   │   ├── ErrorBoundary.tsx   # Graceful error & quota recovery UI
│   │   ├── KarmaView.tsx       # Private karma score, milestones, and user post history
│   │   ├── ModerationView.tsx  # Admin QOTD editor, moderation queue & bulk cleanup
│   │   ├── OfflineIndicator.tsx# Live offline status banner
│   │   ├── PWAInstallButton.tsx# Native install prompt & iOS Safari install guide
│   │   └── ThreadPanel.tsx     # Per-thread OJ / #1 / #2 anonymous reply drawer
│   ├── hooks/
│   │   ├── useOnlineStatus.ts  # Browser connectivity hook
│   │   └── usePWAInstall.ts    # beforeinstallprompt & iOS standalone detection hook
│   ├── lib/
│   │   ├── cardImageExport.ts  # 1080×1350 PNG card generator
│   │   ├── confessionService.ts# Firestore CRUD, voting, reactions, polls & QOTD
│   │   ├── dailyPrompts.ts     # Default rotating Question of the Day bank
│   │   ├── firebase.ts         # Firebase app, auth, and Firestore initialization
│   │   ├── locationService.ts  # Browser Geolocation API + area reverse lookup
│   │   └── timeUtils.ts        # Relative timestamps, expiry countdowns & karma tiers
│   ├── App.tsx                 # Main workspace shell & real-time subscriptions
│   ├── index.css               # Tailwind CSS v4 theme configuration
│   └── types.ts                # Shared TypeScript interfaces & validation limits
├── firestore.rules             # Cloud Firestore security rules
├── firebase-blueprint.json     # Firestore data model schema
├── vite.config.ts              # Vite + VitePWA build configuration
└── package.json
```

---

## Installing as a Phone App (PWA)

When deployed over HTTPS:

- **Android (Chrome/Edge):** Tap **Install Campus Gist** in the app or choose **Install app** from the browser menu.
- **iPhone (Safari):** Tap **Share** (`↑`) → **Add to Home Screen** → **Add**.
- **Desktop (Chrome/Edge):** Click **Install Campus Gist** in the sidebar or the install icon in the address bar.

---

## Contributing

Contributions, bug reports, and feature ideas are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request.

## Security

If you discover a security or privacy vulnerability, please review [SECURITY.md](SECURITY.md) for responsible disclosure instructions.

## License

This project is licensed under the **MIT License** — see the [LICENSE](LICENSE) file for details.
