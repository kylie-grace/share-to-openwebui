# Compatibility and testing

The extension has been tested in **actual Brave on Windows** against **Open WebUI 0.12.3** with a personal API key. Tests submit synthetic content to an existing server; UI fixtures supplement that integration testing. No real Gmail messages or workplace systems were accessed.

| Area | Verified behavior |
| --- | --- |
| Connection and settings | Native optional-origin permission, authentication, dynamic model discovery, save and browser restart. |
| Persistent conversations | User/assistant message tree, server-owned generation, generated title, saved response and normal signed-in Open WebUI history. |
| Popup lifecycle | Submission continues after the popup closes; generation completes after the worker is stopped following server acknowledgement. |
| Generic Markdown | Main text, headings, lists, tables, links and code; synthetic navigation, cookie UI and hidden content excluded. |
| Selection | Auto priority and explicit selection capture; empty selection gives an error. |
| Gmail | Synthetic displayed-thread fixtures: metadata, ordered bodies/quotes and inline unsent draft; inbox and unrelated/hidden material excluded. Fixture capture shared through the real server. |
| Explicit thread expansion | Native installed-popup action expands an 80-message synthetic thread, including delayed batches, then recaptures all messages. Draft unchanged; hidden quotes, unrelated views and embedded controls excluded. |
| Automatic success cleanup | Actual saved response followed by badge/status cleanup after 30.2 seconds, with popup/options closed, worker forcibly stopped and no STATUS polling. Browser alarm wake observed. |
| Screenshot | Actual Brave visible-tab image, saved image and correct vision-model interpretation. |
| Per-share model | Native popup selects a working model while the saved default is deliberately unavailable; successful real generation leaves the default unchanged. |
| Text plus screenshot | Native popup preserves Markdown and the visible-tab image; real vision response combines a canvas-only code with a day found in the text. |
| Selected Gmail files | Native popup checklist selects one synthetic Gmail card; the isolated content script follows a simulated Google attachment redirect under normal CORS. Only that file is fetched. Actual Open WebUI upload/extraction/generation retains its contents and response. |
| Downloaded-file fallback | Native Brave file dialog selects a synthetic local TXT. Popup survives the dialog, the unchecked Gmail files stay excluded, and actual model output reflects the selected file. |
| Document/image uploads | Actual server processes TXT and PDF; PDF plus an image persists in one conversation with the correct document code in the answer. Native signed-in Open WebUI history shows the new chats, document cards, image and saved responses. |
| Failure handling | Actual invalid key, unavailable server, unsupported model and provider failure; duplicate-submit lock, status badge, changed-server recovery and no automatic inference replay. |
| Normal installation | Load unpacked, pinned toolbar, settings retained after restart, direct saved-conversation link and open-after-share navigation. |
| Privacy | Local storage contains settings; session storage contains status/IDs, without capture, image, instruction body or model response. |

Initial end-to-end environment: Brave 1.100.62 / Chromium 158.0.8127.108, Node.js 22.13.1, Playwright Core 1.65.2. Earlier extraction tests also ran on Brave 1.98.63. Version 0.2 adds UI regression tests in the installed Brave: light/dark layout, presets, mode races, polling/error preservation, connection field locking, changed credentials, denied permission, credential removal and narrow settings. Public screenshots show production UI rendered with synthetic browser/server data, not a real account.

Version 0.2 was also checked through the native pinned Brave popup. Live installed-extension sharing and direct conversation navigation passed after a transient network timeout. All eight lifecycle checks passed against the actual server, including an injected failure opening the convenience tab: accepted generation still completed. The test harness now keeps command-line-loaded configuration tests in a separate profile. Reload the installed extension after rebuilding so Brave refreshes its worker script.

Version 0.3 adds eleven unit/API/status checks, six UI regression groups and six Gmail-expansion checks. Coverage includes an already-expanded thread, stale tooltips, fake controls/headings inside messages, missing controls, navigation during expansion and a no-op timeout. The black-and-white light/dark screenshots use production UI with synthetic data. The owner reports successful workplace installation and sharing with 0.2.0; no workplace account or data was accessed by the development agent.

Version 0.4 passes **16 unit/API/worker checks, 10 UI regression groups, 5 Gmail-attachment boundary groups, 6 expansion groups and 4 extraction groups**. Native Brave tests cover Other model, selected-only Gmail downloads, combined text/screenshot and the downloaded-file dialog. Real Open WebUI verifies TXT/PDF content, images, persisted responses and unchanged defaults. All 8 existing lifecycle checks and the installed restart/direct-link smoke test pass again. Normal signed-in history, file cards and answers were checked through the existing Brave UI; the separate frontend automation profile currently requires a fresh manual sign-in. No API key was used as a UI login session.

Attachment negative coverage includes unsupported extensions, bounded file count/size, stale captures, changed threads, excluded body/draft/collapsed cards, Google CORS denial and HTML login responses. Disabled vision/file-context checks pass in the worker regression test; the installed server's current model list does not explicitly advertise either disabled capability, so those particular branches were not exercised against a live advertised model. Office and other file formats are accepted by the extension but their individual server parsers have not been integration-tested.

## Reproduce

Version 0.5 passes **17 unit/API/worker checks and 12 UI groups**, adding first-run keyboard setup without page extraction, Help navigation/version/policy with no external requests, publication-link validation and the updated screenshots. The installed Brave toolbar opened Help through its new question-mark link; the actual first-run options and offline Help checks passed, with settings restored. The real-server installed restart/direct-link smoke passed again. Core sharing behavior and its previously recorded checks remain unchanged. Package verification now covers both unpacked and root-manifest store candidate ZIPs, plus source. The store candidate is not a store approval or separate Chrome compatibility test.

See [CONTRIBUTING.md](../CONTRIBUTING.md) for commands and private test configuration. `npm test` checks prompt/URL/settings boundaries, API response variants, uploads, capabilities and status expiry. `npm run test:extract`, `npm run test:gmail`, `npm run test:attachments` and `npm run test:ui` use installed Brave without a real server. `npm run test:server`, `npm run test:lifecycle`, `npm run test:gmail-e2e`, `npm run test:extras-e2e`, `npm run test:uploads-e2e` and `node tests/installed-smoke.mjs` use a real configured server. Native permission, toolbar and file-picker scenarios require an interactive desktop. Raw evidence, browser profiles and real server values are excluded from the repository and packages.

Version 0.5.1 connects Help and the manifest homepage to the approved public GitHub repository. The release adds two export/privacy regression checks (19 total) and updates the Brave UI checks for the real support links without automatic external requests. Its versioned screenshots use synthetic content. Capture and generation behavior is unchanged from 0.5.0; the owner reports that release works on the work machine. The publication pass does not independently repeat the full real-server or workplace test matrix.

## Limits

- Only Open WebUI **0.12.3** has been integration-tested. Both `task_ids` and `run_ids` acknowledgements are handled. A successful disposable completion is insufficient: a server must support persistent chats and background generation. SSE-only/non-background responses are rejected.
- Real Gmail DOM variations, localization, account-specific attachment URLs and download/CORS policies remain unverified for the new expansion and attachment controls. Expansion recognition currently expects English labels. If controls or cards are missing, expand manually and refresh; use a downloaded file copy when native attachment reading is unavailable. Expand thread does not reveal hidden quoted text. Attachments are a separate explicit opt-in.
- Agent validation uses Brave on Windows; the owner reports successful installation and use on the work machine. Other Chromium browsers, additional physical machines and managed workplace policies have not been independently tested by the development agent.
- Custom model IDs pass unchanged to Open WebUI. Custom knowledge/instructions behavior has not been separately validated. Tools are deliberately disabled; server-managed filters and pipes remain under server control.
- Closing the entire browser before submission acknowledgement can interrupt delivery. A network interruption can leave a saved chat; inspect history before retrying. No automatic replay occurs.
- No full-page screenshots, in-browser PDF-viewer extraction, frame aggregation or closed-shadow-root support. Selected PDF attachments are processed by Open WebUI. No automatic Drive downloads, encrypted-file support or OCR is added. Server parsers, file retention and model context limits apply. Prompt boundaries do not eliminate model prompt injection.
