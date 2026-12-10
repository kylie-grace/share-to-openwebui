# Decisions and prior art

The product is a share button. Open WebUI owns conversations, generation, titles and history. No separate backend, database, chat frontend or provider SDK is needed.

## Extraction

Reviewed current source, manifests/packages and license files on 8 December 2026:

| Project | License | Finding and decision |
| --- | --- | --- |
| [cpdown](https://github.com/ysm-dev/cpdown) | MIT | Practical MV3 content capture; offers Readability, Defuddle and Turndown. Its React/WXT interface, clipboard, token counting and YouTube paths do not serve this product. A fork would require removing more than keeping. No code copied. |
| [Defuddle](https://github.com/kepano/defuddle) | MIT | Selected 0.19.13, full browser bundle, including its Markdown converter. Used by Obsidian Clipper and Page Assist. Synchronous `parse()`, `useAsync:false`, debug disabled; bundle strips console calls. No remote transcript/API fallback. |
| [Obsidian Web Clipper](https://github.com/obsidianmd/obsidian-clipper) | MIT | Confirms browser use of `defuddle/full` and its Markdown converter; its templates, reader and editing UI exceed scope. No code copied. |
| [Mozilla Readability](https://github.com/mozilla/readability) | Apache-2.0 | Mature HTML article extraction, but needs a separate Markdown converter. Avoid a second article engine unless testing demonstrates a need. No code copied. |
| [Page Assist](https://github.com/n4ze3m/page-assist) | MIT | Uses browser `captureVisibleTab` and Defuddle. Full AI frontend, providers, database and sidebar are outside scope. No code copied. |
| [InboxSDK](https://github.com/InboxSDK/InboxSDK) | MIT OR Apache-2.0 | Current Gmail message/compose views confirm reading sender/recipient attributes and scoped message bodies. Its event drivers, application injection and broad SDK are unnecessary for an explicit read-only capture. Original small DOM extractor with synthetic fixtures. No SDK code copied. |
| [Open WebUI](https://github.com/open-webui/open-webui/tree/v0.12.3) | Open WebUI License (branding condition; historical components retain earlier terms) | Protocol integration only; no server/frontend code or branding assets bundled. Inspected matching 0.12.3 tag, rather than relying on current main. |

The built-in browser bundle is about 0.8 MB before compression; this is preferable to maintaining an HTML/Markdown parser. Dependency notices accompany the extension.

## Persistent generation

The [backend-controlled API guide](https://docs.openwebui.com/reference/api-flow/) is a contributed, version-sensitive guide. In 0.12.3, creating a saved message tree, then submitting `chat_id`, caller-generated assistant ID, `user_message`, and a routing `session_id` starts a server-owned task. This version returns `task_ids`; newer documentation describes `run_ids`. Accept either acknowledgement; never silently substitute a disposable OpenAI completion. Poll the saved assistant message for completion, not merely for its first nonempty token.

Use the exact configured model ID so server-defined model instructions and knowledge remain server-managed. Send explicit empty tools and disable optional action features; use legacy knowledge retrieval mode rather than implicitly enabling native builtin tools. Workspace tools are deliberately not activated. Arbitrary administrator-installed model pipes/filters remain controlled by the server and cannot be sandboxed by an extension.

No Socket.IO dependency is required. A routing UUID does not represent an active browser socket. The server must acknowledge background generation; actual completion and UI visibility must be tested independently.

## Privacy and lifecycle

Capture only after a toolbar/context-menu/shortcut action, using `activeTab` and injected isolated-world code. No always-running page scripts, Gmail API, OAuth or mailbox access. Source URLs omit queries/fragments/userinfo; URL paths can still contain sensitive identifiers and must be reviewed. Links in captured content are sanitized too. Preview uses plain text, never executable HTML.

Credentials/settings use local storage restricted to trusted extension contexts. Capture data lives only in memory until sent to the server; it is never written to extension storage. Session-only submission metadata permits status checks after popup closure and worker suspension, without storing content or responses. There is no local chat history. A failed/uncertain generation submission is not automatically replayed, preventing duplicate inference. Saved source messages can be opened in Open WebUI for recovery.

The popup is disposable. The service worker submits generation and then uses alarms to inspect server state; Open WebUI continues generation without either UI remaining connected. Closing the browser before server acknowledgement can still interrupt delivery, and cannot safely be hidden behind a success message.

## Explicit expansion and temporary success status

Gmail expansion is a separate user action. The injected code recognizes the displayed thread's native English-labeled Expand all control, excluding controls/headings inside message bodies, drafts and dialogs. It clicks once, waits for loaded bodies and a settled view, and refuses navigation, missing controls or incomplete expansion. Already-expanded threads are never collapsed. The popup selects Markdown for this explicit whole-thread action, preventing an existing text selection from overriding it. Generic captures never expand content automatically. Gmail's documented [semicolon shortcut](https://support.google.com/mail/answer/6594) is offered as a manual fallback; no synthetic keystrokes are sent to editable drafts.

Success records gain a completion timestamp and expire after 30 seconds. The existing [browser alarms API](https://developer.chrome.com/docs/extensions/reference/api/alarms) handles cleanup while the popup is closed; startup/status checks reconcile overdue records. Job writes and removal are serialized so stale completion cleanup cannot remove a newer submission. Failures retain their existing explicit dismissal. Only status/IDs are removed; the saved Open WebUI conversation is untouched.

## Optional models, visuals and selected files

Model overrides are popup-memory values submitted with one share, never written to Settings. Model discovery is lazy when Other is selected. The existing visible-tab screenshot API can supplement Markdown without another permission or capture engine. One collapsed Model & extras control contains these infrequent choices.

Reopening the popup while the source/files are still being saved defers capture until submission is acknowledged. The worker also rejects recapture during that interval, including context-menu capture, so another UI cannot invalidate the active Gmail attachment snapshot. Once the source is saved, a reopened popup can capture normally while server-owned generation continues.

For Gmail, list only native attachment cards belonging to expanded messages, outside bodies/drafts/dialogs. Reveal an unchecked checklist only after opt-in. Keep signed URLs and DOM references in the injected isolated-world module; pass opaque keys to the popup and verify the snapshot again on Share. Fetch the selected same-account native HTTPS URLs with normal credentialed browser fetch, CORS and bounded streaming. Allow Google's attachment redirect host; never add broad Google host permissions, read cookies, synthesize downloads into disk files or bypass browser protections. Drive links and browser-denied downloads use the standard file picker for a user-downloaded copy. File count/type/combined size are checked again in the worker.

Matching Open WebUI 0.12.3 source and the actual server confirm multipart `POST /api/v1/files/?process=true`, followed by `GET /api/v1/files/{id}/process/status`. Wait for completed extraction before creating the chat. Persist document descriptors in the user message and pass them as completion `files` with full context; raster images use persisted multimodal image descriptors. No extraction library or upload backend is added to the extension. Documents remain in Open WebUI Files, including possible partial uploads after failure. The UI documents this retention and the server's parser/context limits. Actual TXT/PDF contents and images were read by the configured model and retained in history; other parsers depend on server configuration.
