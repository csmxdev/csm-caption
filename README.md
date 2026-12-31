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
- Templates can be imported/exported as versioned JSON files. JSON templates configure supported caption looks, fonts, colors, layout, animation, and video ratio/transitions; imported templates are saved on-device.
- 22 caption templates, 6 animations, and Bengali fonts.
- Manual subtitle layers with SRT/VTT import and export alongside word-timed AI captions.
- Video filters, adjustments, per-clip fades to/from black or white, text, stickers, music, imported multi-file audio tracks, and voiceover; audio can be extracted from a selected video clip, and audio tracks include waveforms, repositioning, vertical reordering, mute, trim, split, duplicate, and independent fade-in/out. Selected video clips can be duplicated with their captions and overlays. They have original-audio controls and independent crop/fit, scale, position, rotation, and flip controls shared by preview and Media3 export; video transform and original-audio volume can be animated with interpolated keyframes. Exported mixes are peak-protected. Image, text, and sticker layers support interpolated position, size, rotation, and opacity keyframes with easing in preview and export. Video speed supports 0.25x–4x presets and a custom slider. The video timeline supports multi-select import, insert-at-playhead, drag-to-reorder, ripple delete, two-sided trim, playhead split, zoom, and snapping. Multiple images can be imported as overlay layers. Captions and visual layers stay aligned with their source clip as the sequence changes.
- On-device video editing and export; only short audio chunks are sent to the selected caption service.
- Local drafts preserve multi-clip projects and offer gallery-based video replacement when a saved clip can no longer be opened. Imported media and restored cloud-backup videos are stored in persistent private app storage; cloud backup uploads and restores each video clip as a separate asset alongside project settings and audio. Export progress is shown in-app, with selectable resolution/frame rate and a custom output filename.
- Persistent personal fonts, with admin-shared fonts shown first in the library.
- In-app admin notifications when a new account is created.

## Editor upgrade plan

See [`UPGRADE_PLAN.md`](UPGRADE_PLAN.md) for the phased rebuild scope, current implementation status, and verified limitations.

## Template JSON

Open a template category and choose **JSON Import**, or choose **JSON Export** on a template card. Imported templates are stored locally; export a template to share it. A JSON file can contain one template:

```json
{
  "format": "csm-caption-template",
  "version": 1,
  "template": {
    "name": "My Neon",
    "description": "Bright word-by-word captions",
    "category": "short",
    "style": {
      "template": "neon",
      "font": "CsmBaloo",
      "anim": "bounce",
      "size": 10,
      "x": 0.5,
      "y": 0.76,
      "per": 3,
      "highlight": "#22e7ff",
      "glow": "#ff2bd6",
      "panel": "glass",
      "mode": "word",
      "entryDir": "up",
      "entryMotion": "fall",
      "entryStagger": "word",
      "entrySpeed": 1.2
    },
    "edit": {
      "ratio": "9:16",
      "intro": "zoom",
      "outro": "black"
    }
  }
}
```

Only the app's built-in caption looks, fonts, animation effects, and validated settings are accepted; JSON cannot add executable code or renderer effects that the app does not support. Personal uploaded fonts need to exist on the device/account to render correctly.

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
