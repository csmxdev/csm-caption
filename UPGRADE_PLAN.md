# CSM Caption editor upgrade plan

## Existing architecture

- Capacitor 9 hosts the HTML/CSS/JavaScript editor and registers native Android plugins.
- `www/app.js` owns the active project, sequential multi-clip timeline, preview, caption workflow, and export orchestration.
- `www/draft.js` stores project state and media blobs in IndexedDB and provides draft history, undo/redo, and cloud backup.
- `native/CsmMediaPlugin.java` provides Android media access and Media3 Transformer rendering.
- `worker/worker.js` provides authenticated caption, font, backup, and admin APIs; Firebase and Gemini/Worker settings are configured by the setup workflow.

## Phases

1. **Project asset durability — implemented.** Store imported media in private persistent app storage, migrate older cache-backed drafts when they are reopened, and keep downloaded cloud-backup videos after Android clears its cache. No account, API, or Firebase data format changes.
2. **Project and import foundations — partially implemented.** Multi-select video import creates ordered clips in one project; multi-select images create overlay layers; media sorting uses MediaStore timestamps; SRT/VTT subtitles can be imported/exported; audio can be extracted from a selected video clip or imported as multiple independent waveform tracks and mixed on export; additional frame ratios and export rates are available. Cloud backups now upload and restore projects with multiple video clips. Draft reopening stages media/audio/font restoration before replacing active editor state and offers sequential gallery-based replacement when a saved video is unavailable. Improve recovery for other media types and project metadata, then add additional supported formats without bypassing Android native handling.
3. **Timeline and edit-state foundations — partially implemented.** Imported audio files appear as independent waveform tracks and support timeline movement/reordering, mute, source trimming, playhead splitting, per-track fade-in/fade-out, and duplication; selected video clips can be duplicated with their captions, overlays, transforms, volume automation, and outer boundary transitions intact. Video clips have original-audio volume/mute and independent transform controls, shared by preview and Media3 export. Image, text, and sticker layers support editable interpolated transform/opacity keyframes; video transform and original-audio volume are also keyframeable. Keyframes support linear and eased interpolation. Undo/redo restores audio controls, fonts, and project metadata, including removal of style fields absent from the target state. Continue consolidating edit operations around project state and verify clip timing/ownership after split, trim, reorder, and deletion.
4. **Native render parity — partially implemented.** Media3 renders trimmed sequential clips, selected resolution/FPS, color matrices, caption/visual overlays, speed, per-clip transform and fit/crop, per-boundary fades to/from black or white, rasterized overlay keyframe animation, sampled video-transform keyframes, basic project intro/outro zoom, and the composed audio mix with per-clip volume automation; gallery saves now accept a sanitized output filename. Continue aligning preview/export transforms and broaden verified effects/codecs without exposing fake controls.
5. **UX, performance, and regression coverage.** Refine responsive editor workflows, storage/error handling, low-memory behavior, and the Android test matrix.

## Known limitations from the current implementation

- The timeline is a sequential video-clip editor with caption and visual-layer tracks, not a general arbitrary multi-track video compositor.
- Cloud backup stores multi-clip source videos separately from project settings and audio assets; it still does not include arbitrary URI-backed overlay media unless copied into the project.
- The native renderer has a narrower effect and track model than the requested full studio; multi-track video compositing, cross-dissolve/slide/zoom transitions, codec controls, advanced filter animation, and several requested audio-mixing controls are not implemented. Visual-layer keyframes cover position, size, rotation, and opacity; video-clip keyframes cover position, scale, rotation, and original-audio volume.
- Imported audio tracks support independent volume, timeline positioning and reordering, mute, source trimming, playhead splitting, fade-in/fade-out, and duplication (12 MB per imported file); arbitrary video tracks are not implemented yet. Audio peak protection currently applies global gain reduction to the finished mix, not a dynamic limiter.
- Reverse/freeze-frame, broad transition choices, 2K/4K output, bitrate/codec controls, and calculated compression estimates are not implemented. Replacing a missing draft video requires a selected source at least as long as the clip's stored source range; automatic source-content matching is not available.
- Subtitle import currently requires non-overlapping cues that fit within the project duration; imported word timing is distributed evenly across each cue.
- The Android project is generated by `.github/workflows/setup.yml`; a release build requires repository secrets for Firebase, signing, and Cloudflare.

