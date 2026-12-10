# Contributing

Keep this a share button: local capture, optional instructions, persistent Open WebUI conversation. Avoid adding a chat frontend, telemetry, provider SDKs or a backend.

## Build and check

Use Node.js 22+ and Git. No development tools are required by extension users.

```sh
npm ci
npm test
npm run build
npm run audit:public
npm run package
```

For Brave-based checks, install Brave and run `npm run test:extract` and `npm run test:ui`. The runner detects standard Windows, macOS and Linux install paths; set `BRAVE_PATH` if needed. Tests use profiles/cache/temp below the checkout and do not download Chromium. UI tests intercept synthetic server data and generate the README screenshots. They do not validate a live Open WebUI server.

UI coverage also checks first-run keyboard navigation with no capture, Help links/version/privacy without external requests, and renders the versioned store images. `node tests/public-ui-e2e.mjs` checks native toolbar Help in the installed Brave profile, real first-run options, restored settings and offline Help. It temporarily clears settings only in that isolated profile and restores them in `finally`.

`src/privacy.js` is the single policy source. Build generates `docs/PRIVACY.md` and the packaged copy; Help renders the same text safely. Commit intentional policy updates and regenerated docs together. `src/publication.js` contains the approved public repository for homepage and Help links. Change it only to a real maintainer-approved destination; never bundle the private primary remote. See `docs/STORE-PREPARATION.md` for the remaining store submission gates.

`npm run test:gmail` checks an 80-message synthetic thread, delayed expansion, unchanged drafts, unsafe controls, navigation and incomplete loading. `npm run test:gmail-e2e` uses the installed profile and real configured Open WebUI server. At its native checkpoint, open the pinned popup on the synthetic Gmail tab and click Expand thread. The test then shares synthetic content, verifies the saved response, closes extension UI, suspends the worker and verifies that the success alarm wakes it and clears status without polling. It never contacts real Gmail.

`npm run test:attachments` intercepts a synthetic Gmail page and all attachment redirect requests in actual Brave. It checks metadata scope, selected-only reads, CORS refusal, HTML sign-in responses, byte bounds and stale snapshots. Direct DevTools Fetch interception covers every redirect; ordinary Playwright routing intercepts only the first URL in a chain. Browser security stays enabled and no real Gmail account is used.

`npm run test:extras-e2e` has native installed-popup checkpoints for Other model, chosen Gmail attachments and text with a screenshot; it uses real Open WebUI generation and checks saved results and storage privacy. `npm run test:uploads-e2e` checks the installed worker with a synthetic PDF and image, rejects unsupported files/unavailable overrides, and exercises disabled capabilities when the real server advertises them. These tests upload synthetic files to the configured account's Open WebUI file library as well as creating chats. Office parsers and real Gmail layout variations need separate validation.

`node tests/picker-e2e.mjs` checks the native file dialog at its printed checkpoint; choose only the generated synthetic file in `temp/`. `node tests/frontend-extras.mjs` checks the latest extras-test conversations in the normal Open WebUI frontend, using an existing manual sign-in in the isolated frontend profile. It never treats an API key as a browser login token.

On Windows, dot-source `scripts/environment.ps1` first to keep temporary files and package-manager caches in the checkout. On POSIX systems, set `TMPDIR="$PWD/temp"`, `npm_config_cache="$PWD/cache/npm"` and `PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1` after creating those directories if you need the same storage isolation. Keep browser profiles and test evidence out of commits.

## Real server checks

Create ignored `private/server.json` with `{"serverUrl":"https://openwebui.example.org","model":"YOUR_MODEL_ID"}` and ignored `private/openwebui-api-key.txt` containing a personal key. Never use real email/page content as test data. These tests create synthetic conversations in the configured account.

`npm run probe` followed by `node scripts/verify-probe.mjs` in a separate process checks generation after the initiator exits. `npm run test:server` checks authentication/model failures and a vision request. `npm run test:brave` configures a separate disposable profile through its UI; native origin prompts require an interactive desktop. The remaining extension integration tests use the normal unpacked installation in `private/brave-profile`. Install/configure it once using `node tests/install-session.mjs` and native Load unpacked. After rebuilding, click Reload on its extension card, or close that test browser and run `npm run reload:installed`, to refresh the worker's cached script. `npm run test:e2e` requires native toolbar interaction at its printed checkpoints. `npm run test:lifecycle` checks duplicates and asynchronous failures. `node tests/installed-smoke.mjs` checks settings, capture delivery and direct navigation after restart. Do not add blanket permissions or bypass browser/certificate controls to make tests pass.

## Changes

Describe the user-visible change, relevant validation and remaining limits. Include attribution for reused code and review dependency licenses. Add focused regression coverage for behavioral fixes; keep cosmetic changes simple. Use synthetic example addresses and content in fixtures, screenshots and reports. Never include API keys, captured content, internal infrastructure addresses or real account identifiers in issues or pull requests.

Attribute agent-authored work to Codex. The public export uses `Codex <267193182+codex@users.noreply.github.com>` for its author and committer. Preserve accurate human and third-party attribution; this convention does not change copyright or license notices.

`npm run package` writes deterministic runtime/source ZIPs, a separate store upload candidate with a root-level manifest, and checksums; `npm run verify:package` checks all three. Commit intended files first: source packaging includes Git-tracked files only. The public source export excludes local maintainer notes and creates a fresh repository without primary-development history. It never creates a remote or publishes anything.
