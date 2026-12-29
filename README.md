# CSM Caption Studio

Android video editor with an in-app guided caption flow. When a user taps **AI Caption**, the app asks for:

1. Caption language: Bangla, English, Hinglish, or automatic detection.
2. Caption engine: Gemini or Worker AI.
3. Server: a numbered Gemini key or Cloudflare Worker account.

The selected server is used for the complete run. Progress and per-chunk results are shown while captions are generated; errors and server responses are also saved in Settings > Bug log.

## Features

- 22 caption templates, 6 animations, and Bengali fonts.
- Video filters, adjustments, transitions, text, stickers, music, and voiceover.
- On-device video editing and export; only short audio chunks are sent to the selected caption service.
- Drafts, cloud backup, and export progress.

## Build and deploy

Add these GitHub Actions secrets before running **Actions > setup > Run workflow**:

- `CF_API_TOKEN_1` and `CF_ACCOUNT_ID_1` (required); optionally add numbered pairs through `_5`. Each configured pair becomes a Worker AI server.
- `GEMINI_API_KEYS`: Gemini API keys, one per line. Each non-empty line appears as a numbered Gemini server.
- `GOOGLE_SERVICES_JSON`, `KEYSTORE_BASE64`, `KEYSTORE_PASSWORD`, and six-digit `WATERMARK_PIN`.
- Firebase database secrets: `FIREBASE_DB_URL` and `FIREBASE_DB_SECRET`.
- Cloudinary secrets: `CLOUDINARY_CLOUD`, `CLOUDINARY_KEY`, and `CLOUDINARY_SECRET`.

The workflow deploys Workers, generates the app's runtime server counts, builds a signed release APK, and uploads it as the `CSM-Caption-apk` artifact.

## Main code

- `www/app.js` — editor, guided caption selection, progress, and export.
- `www/draft.js` — drafts, bug logs, and admin tools.
- `www/style.css` / `www/index.html` — app UI.
- `worker/worker.js` — authenticated caption API and Gemini/Worker AI routing.
- `native/CsmMediaPlugin.java` — Media3 video processing.
