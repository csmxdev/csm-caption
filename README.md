# CSM Caption Studio

Android video editor with an in-app guided caption flow. When a user taps **AI Caption**, the app asks for:

1. Caption language: Bangla, English, Hinglish, or automatic detection.
2. Caption engine: Gemini or Worker AI.
3. Server: a numbered Gemini key or Cloudflare Worker account.

The selected server is used for the complete run. Captions are proofread for spelling, punctuation, and capitalization without changing word timing. Progress and per-chunk results are shown while captions are generated; errors and server responses are also saved in Settings > Bug log.

## Features

- Branded animated launch splash with a matching Android system splash.
- One-tap Music Reel, Long Music Video, Short/Reel, and Status templates that apply caption styling, font, ratio, and transitions before caption generation.
- 20 additional curated premium caption presets, plus a first-open walkthrough and a home-screen problem-report form with optional compressed screenshots; reports are private to the developer dashboard.
- Custom templates sync privately to the signed-in account by default; explicit publishing adds them to the community gallery with report-based auto-hiding and per-account rate limits.
- Caption templates use `.csm` ZIP packages containing `manifest.json`, `caption.html`, `style.css`, and optional bundled files under `assets/`. HTML/CSS templates are imported in the editor, previewed on-device, and rasterized into the exported video; private cloud sync is available from the editor template panel.
- 23 built-in caption looks, 20 additional Premium one-tap presets, 6 animations, and Bengali fonts.
- Manual subtitle layers with SRT/VTT import and export alongside word-timed AI captions.
- Video filters, adjustments, per-clip fades to/from black or white, text, stickers, music, imported multi-file audio tracks, and voiceover; audio can be extracted from a selected video clip, and audio tracks include waveforms, repositioning, vertical reordering, mute, trim, split, duplicate, and independent fade-in/out. Selected video clips can be duplicated with their captions and overlays. They have original-audio controls and independent crop/fit, scale, position, rotation, and flip controls shared by preview and Media3 export; video transform and original-audio volume can be animated with interpolated keyframes. Exported mixes are peak-protected. Image, text, and sticker layers support interpolated position, size, rotation, and opacity keyframes with easing in preview and export. Video speed supports 0.25x–4x presets and a custom slider. The video timeline supports multi-select import, insert-at-playhead, drag-to-reorder, ripple delete, two-sided trim, playhead split, zoom, and snapping. Multiple images can be imported as overlay layers. Captions and visual layers stay aligned with their source clip as the sequence changes.
- On-device video editing and export; only short audio chunks are sent to the selected caption service.
- Local drafts preserve multi-clip projects and offer gallery-based video replacement when a saved clip can no longer be opened. Imported media and restored cloud-backup videos are stored in persistent private app storage; cloud backup uploads and restores each video clip as a separate asset alongside project settings and audio. Export progress is shown in-app, with selectable resolution/frame rate and a custom output filename.
- Persistent personal fonts, with admin-shared fonts shown first in the library.
- In-app admin notifications when a new account is created.

## Editor upgrade plan

See [`UPGRADE_PLAN.md`](UPGRADE_PLAN.md) for the phased rebuild scope, current implementation status, and verified limitations.

## CSM caption templates

Open the editor's **Template** panel to import `.csm` files. Each built-in caption look has an **Export .csm** button, and the current design can also be exported. A CSM is a ZIP archive with a small `manifest.json`, `caption.html`, `style.css`, and optional `assets/` files (PNG/JPEG/WebP images or WOFF/WOFF2/TTF/OTF fonts). The HTML uses `{{words}}` or `{{text}}` for caption content; `{{activeWord}}`, `{{activeIndex}}`, `{{progress}}`, `{{timeMs}}`, `{{lineTimeMs}}`, and `{{lineDurationMs}}` are also available. Word spans receive `.csm-word` and `.is-active` classes, so CSS can style the active word and animate it deterministically using `animation-delay: calc(0ms - var(--csm-word-time))`. The live preview and exported frames use matching output-size viewports, so CSS sizing, including `vmin`, media queries, and bundled fonts, stays consistent.

Example `manifest.json`:

```json
{
  "format": "csm-caption-template",
  "version": 1,
  "name": "Neon Gradient",
  "description": "Word-timed neon captions",
  "category": "short"
}
```

`caption.html`:

```html
<div class="caption"><div class="words">{{words}}</div></div>
```

`style.css`:

```css
.caption {
  position: absolute;
  left: 50%;
  top: 76%;
  transform: translate(-50%, -50%);
  font: 800 8vmin CsmBaloo, sans-serif;
}
.csm-word {
  display: inline-block;
  color: #fff;
}
.csm-word.is-active {
  background: linear-gradient(90deg, #fff176, #ff4da6);
  background-clip: text;
  -webkit-text-fill-color: transparent;
  animation: pop 280ms both;
  animation-delay: calc(0ms - var(--csm-word-time));
}
@keyframes pop {
  from { transform: scale(.6); opacity: .2; }
  to { transform: scale(1); opacity: 1; }
}
```

Imported templates cannot run JavaScript; external URLs, event handlers, and active HTML are rejected. Images/fonts must be included in `assets/` and referenced by a relative path such as `assets/logo.png`. HTML and CSS are limited to 48 KB each; an archive can contain up to 24 assets and is limited to 8 MB, with up to 600 KB of bundled assets. Private cloud sync is the default and also allows up to 600 KB of bundled assets; use **Publish** on a synced template to share it with the community, **Make private** to unpublish it, and **Report** to flag a public template.

## Build and deploy

Add these GitHub Actions secrets before running **Actions > setup > Run workflow**:

- `CF_API_TOKEN_1` and `CF_ACCOUNT_ID_1` (required); optionally add numbered pairs through `_5`. Each configured pair becomes a Worker AI server.
- `GEMINI_API_KEYS`: Gemini API keys, one per line. Each non-empty line appears as a numbered Gemini server.
- `GOOGLE_SERVICES_JSON`, `KEYSTORE_BASE64`, `KEYSTORE_PASSWORD`, and six-digit `WATERMARK_PIN`.
- The Firebase Android app must include the SHA-1 fingerprint of the release keystore in `KEYSTORE_BASE64`; the workflow checks this before building.
- Firebase database secrets: `FIREBASE_DB_URL` and `FIREBASE_DB_SECRET`.
- Cloudinary secrets: `CLOUDINARY_CLOUD`, `CLOUDINARY_KEY`, and `CLOUDINARY_SECRET`.

The workflow deploys Workers, generates the app's runtime server counts, builds a signed release APK, and uploads it as the `CSM-Caption-apk` artifact.

## Main code

- `www/app.js` — editor, guided caption selection, progress, and export.
- `www/csm-template.js` — `.csm` ZIP packages, validation, and HTML/CSS caption frames.
- `www/templates.js` — lightweight built-in video template presets.
- `www/draft.js` — drafts, bug logs, and admin tools.
- `www/style.css` / `www/index.html` — app UI.
- `worker/worker.js` — authenticated caption, font-library, backup, and admin APIs.
- `native/CsmMediaPlugin.java` — Media3 video processing and isolated Android WebView caption rendering.
