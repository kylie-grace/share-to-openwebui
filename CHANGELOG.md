# Changelog

## Unreleased

- Make ZIP timestamps independent of the build machine's time zone. Version 0.5.1's Linux and Windows builds contain identical files, but their ZIP metadata differs. Published 0.5.1 assets and checksums are retained unchanged.

## 0.5.1 — 2026-12-10

- First public GitHub release, with source, issues and releases links in Help and the approved repository as the extension homepage.
- Codex attribution in the clean public history and README. Internal development notes, credentials and private history stay outside the public export.
- Strengthened public-source checks and regression coverage for export privacy and author identity; refreshed versioned screenshots.
- Capture, generation, settings, permissions and installation identity remain unchanged from 0.5.0.

## 0.5.0 — 2026-12-09

- First-run connection panel explains the prerequisites and opens Settings; unconfigured users do not trigger page extraction.
- Discreet **? Help** link in the popup and connection/help links in Settings. Bundled Help includes setup, capture choices, troubleshooting, privacy, support guidance and the installed version; works offline.
- One privacy-policy source generates the packaged/public policy and Help text. Explains server/model-provider handling, credential storage and file retention without promising that self-hosted inference is always local.
- Refreshed versioned screenshots, 1280×800 store previews, 128px padded icon and original 440×280 promotional tile. Added a separate ZIP candidate with the manifest at its root for a future store upload.
- Honest alternatives review and store submission worksheet, including outstanding public URLs, publisher/transport decisions and compatibility checks. No GitHub/store publication, new dependency or new permission.

## 0.4.0 — 2026-12-09

- Discreet **Model & extras** control keeps the everyday popup compact. **Other model…** reveals a dynamically populated per-share model selector without changing the saved default.
- Optional visible-tab screenshot accompanies the text capture, with both available in the preview.
- Gmail **Include attachments** reveals a checklist with no files selected automatically. Only checked native attachment cards are fetched on Share; downloaded-file selection provides a fallback for Drive links or browser restrictions.
- PDF, modern Office documents, text/Markdown/CSV/JSON and common raster images; maximum 5 files and 10 MB total. Documents use Open WebUI file processing and images use the chosen vision model.
- Native Brave popup and real-server validation for model overrides, selected attachments, document extraction and combined text/image generation; CORS, stale-thread and file-boundary regression checks. Updated versioned screenshots avoid stale repository image caches.
- Reopening the popup while source/files are still being saved defers recapture, preserving the active attachment references until submission is acknowledged.

## 0.3.0 — 2026-12-09

- Gmail **Expand thread** button invokes the displayed conversation's native Expand all control, waits for loaded messages, and refreshes the preview. Expansion never submits a share or changes a draft.
- Successful status and toolbar checkmark clear automatically about 30 seconds after the response is confirmed saved. Browser alarms survive popup closure and worker suspension; failures remain visible until dismissed.
- Black-and-white light/dark design, grayscale toolbar icon, and layered cards, fields and Share button.
- Long-thread expansion, stale-tooltip/unsafe-control checks, status-expiry unit coverage and native Brave/real-server expiry validation.

## 0.2.0 — 2026-12-09

- Refreshed popup with a prominent Share button, selected prompt chips, light/dark themes and an original share icon.
- Clearer connection settings with show/hide key, numbered sections and controls locked during authentication/model discovery.
- Preserve capture/submission errors during background polling; discard stale results when capture modes change.
- Handle background task acknowledgement variants and malformed model/completion entries more defensively.
- Public README screenshots, contributor/security guides, issue templates and build/package CI.
- Clean public source export, excluding local maintainer notes and earlier development history; portable Brave test discovery.
- Updated the packaging dependency to address its malformed-ZIP advisory.

## 0.1.0 — initial development release

- Vanilla JavaScript MV3 share button with optional origin permissions and local settings.
- Persistent Open WebUI message trees and server-owned background generation; accepts `task_ids` and `run_ids` acknowledgements.
- Locally bundled Defuddle Markdown, selected text, scoped Gmail thread/draft extraction, and visible-tab screenshots.
- Prompt presets, previews, status badge, saved conversation links, context menu, and keyboard shortcut.
- Reproducible portable extension/source ZIPs with dependency notices.

See the testing report for validation status and limitations. macOS installation uses the same package; a physical work Mac and managed workplace systems remain unverified.
