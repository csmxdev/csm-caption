# CSM Caption Studio

Android video editor with an in-app guided caption flow. When a user taps **AI Caption**, the app asks for:

1. Caption language: Bangla, English, Hinglish, or automatic detection.
2. Caption engine: Gemini or Worker AI.
3. Server: a numbered Gemini key or Cloudflare Worker account.

The selected server is used for the complete run. Captions are proofread for spelling, punctuation, and capitalization without changing word timing. Progress and per-chunk results are shown while captions are generated; errors and server responses are also saved in Settings > Bug log.

## Features

- Branded animated launch splash with a matching Android system splash.
- One-tap Music Reel, Long Music Video, Short/Reel, and Status templates that apply caption styling, font, ratio, and transitions before caption generation.
- Custom templates sync to the signed-in account; publishing adds them to the community gallery with report-based auto-hiding and per-account rate limits.
- 22 caption templates, 6 animations, and Bengali fonts.
- Manual subtitle layers with SRT/VTT import and export alongside word-timed AI captions.
- Video filters, adjustments, transitions, text, stickers, music, imported multi-file audio tracks, and voiceover; audio tracks include waveforms, can be repositioned, vertically reordered, muted, trimmed, split, duplicated, and faded in/out independently, and are peak-protected during export mixing. The video timeline supports multi-select import, insert-at-playhead, drag-to-reorder, ripple delete, two-sided trim, playhead split, zoom, and snapping. Multiple images can be imported as overlay layers. Captions and visual layers stay aligned with their source clip as the sequence changes.
- On-device video editing and export; only short audio chunks are sent to the selected caption service.
- Local drafts preserve multi-clip projects. Imported media and restored cloud-backup videos are stored in persistent private app storage; cloud backup currently supports single-video drafts. Export progress is shown in-app, with selectable resolution/frame rate and a custom output filename.
- Persistent personal fonts, with admin-shared fonts shown first in the library.
- In-app admin notifications when a new account is created.

## Editor upgrade plan

See [`UPGRADE_PLAN.md`](UPGRADE_PLAN.md) for the phased rebuild scope, current implementation status, and verified limitations.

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
- `www/templates.js` — lightweight built-in video template presets.
- `www/draft.js` — drafts, bug logs, and admin tools.
- `www/style.css` / `www/index.html` — app UI.
- `worker/worker.js` — authenticated caption, font-library, backup, and admin APIs.
- `native/CsmMediaPlugin.java` — Media3 video processing.
