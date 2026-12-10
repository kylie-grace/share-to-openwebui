# Security

This extension handles potentially private browser content. Capture happens only on explicit action, extraction runs locally, and captured content goes directly to the configured Open WebUI server. There is no telemetry, remote executable code or extension conversation history.

Gmail attachment listing reads metadata from the displayed expanded messages. Only explicitly selected files are fetched on Share, through Gmail's native HTTPS attachment URLs and normal browser CORS checks. The API key is never sent to Gmail, and the extension never reads cookies or requests mailbox-wide permission. Signed download URLs stay in content-script memory; the popup receives opaque references and filenames. Navigation, recapture and changed cards invalidate those references. Drive links and blocked downloads require a user-selected downloaded copy. File bytes remain in memory until submission, never extension storage. Uploaded documents are retained by Open WebUI's file library and may remain after an interrupted or failed share.

Keys use local browser storage, not sync. This storage is not an encrypted credential vault: anyone with sufficient access to the browser profile can recover a key. Use HTTPS and an appropriately restricted personal key. Optional site permission applies to the configured origin, not a single reverse-proxy path. Review captures before sending sensitive content.

The [privacy policy](docs/PRIVACY.md) describes handling and retention in full. The configured server can forward content to its own model providers or integrations; no extension telemetry does not mean server-side processing stays local. Offline Help makes no server request and does not collect/upload diagnostics. Public source/support links are enabled only after the actual repository is approved; private forge URLs are not bundled.

Captured content is untrusted. Plain-text preview and separate prompt boundaries prevent extension-side execution; they cannot guarantee that a model ignores prompt injection. The extension disables tools and external-action features. Server-defined filters, pipes, integrations and retention policies remain under the server administrator's control.

If you find a vulnerability, use the hosting platform's private vulnerability-reporting feature when available, or contact the maintainer privately. Do not post credentials, real messages, private server addresses or exploitable account details in a public issue. A minimal synthetic reproduction is preferred. Revoke any exposed API key in Open WebUI.

Only the latest release receives fixes. Compatibility is documented in [the testing report](docs/TESTING.md); other Open WebUI versions require validation.
