# Resolve AI — Intelligent IT Help Desk

An enterprise IT Help Desk and ITSM web application built with React, Vite, Tailwind CSS, Recharts, Firebase (Authentication, Cloud Firestore, Storage), and server-side Gemini AI via Express (`server.js`) and Netlify Functions (`netlify/functions/*`).

## Local Development

```bash
npm install
npm test
npm run dev
```

The development server runs on port `3000` with Express serving `/api/ai/*` alongside Vite middleware.

## Environment Variables

Configure these in your hosting environment (never commit real secrets):

- `GEMINI_API_KEY` — Server-side Gemini API key used by `server.js` and `netlify/functions/*`.
- `APP_URL` — Public URL of the deployed application.

## Firebase Setup

1. **Authentication**: Google Sign-In is enabled out of the box. To enable Email/Password login and registration as well, turn on the Email/Password provider in Firebase Console → Authentication → Sign-in method.
2. **Firestore**: Rules live in `firestore.rules` and composite indexes in `firestore.indexes.json`. Always review and harden security rules for your organization before broad rollout.
3. **Storage**: Attachment rules live in `storage.rules`. If deploying against a named Enterprise Firestore database instead of `(default)`, update the `firestore.exists(...)` database ID in `storage.rules` to match your `firebase-applet-config.json` `firestoreDatabaseId`.
4. **First Admin Bootstrap**: The initial verified admin account is configured in `firestore.rules`. Additional admins and engineers can be promoted from the **Users** screen once signed in as an admin.

## Netlify Deployment

1. Push this repository to GitHub and import it into Netlify.
2. `netlify.toml` configures the build command (`npm run build`), publish directory (`dist`), and serverless functions directory (`netlify/functions`).
3. Add `GEMINI_API_KEY` as a secret environment variable in Netlify site settings.
4. Add your Netlify domain to Firebase Console → Authentication → Settings → Authorized domains.
