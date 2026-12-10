# Chrome Web Store preparation

Updated 10 December 2026. This is a submission worksheet, not a statement of store approval. The [public GitHub repository](https://github.com/kylie-grace/share-to-openwebui) is approved for source, support and releases. No store developer account, item, upload or publication is claimed.

## Product and listing draft

**Name:** Share to Open WebUI

**Short description:** Share pages, selections, Gmail threads and optional files to your existing Open WebUI. Responses stay in your chat history.

**Single purpose:** Capture content explicitly chosen from the active browser tab, submit it with optional instructions to the user's existing Open WebUI server, and create a persistent conversation there.

**Long description draft:**

Share what you are reading to the Open WebUI you already use. Capture clean page Markdown, selected text, a displayed Gmail thread or the visible tab. Add an instruction or quick prompt and let your server generate and save the conversation in your normal chat history. You can close the popup and keep working.

Optional controls stay behind Model & extras. Choose another model for one share, add a screenshot to the text, or explicitly select Gmail attachments. Documents are processed by your own Open WebUI; screenshots and image files need a vision model. The extension has no separate chat frontend, local chat history or analytics.

Requires an existing Open WebUI server, a personal API key with the necessary endpoint permissions, and an available model. Open WebUI 0.12.3 and actual Brave on Windows are integration-tested. Other versions, browser policies, document parsers and Gmail layouts need validation. No Gmail API or additional Google OAuth is required. The extension is independent of Open WebUI, Brave and Google.

Do not claim that it is the first extension of this kind, works with all servers/models, guarantees confidentiality, or is an official Open WebUI product. See [the alternatives review](ALTERNATIVES.md).

## Permissions explanation draft

| Permission | User-facing reason |
| --- | --- |
| `activeTab` | Temporary access to the chosen tab after an explicit action, for capture or a viewport screenshot. |
| `scripting` | Inject the locally bundled extractor or invoke explicit native Gmail expansion/read operations in that tab. No always-running site script. |
| `storage` | Local connection preferences/key and session-only submission metadata. No captured content, attachment bytes or responses are stored there. |
| `contextMenus` | Explicit right-click selection/page sharing. |
| `alarms` | Inspect saved server-side generation and clear temporary success status while the popup/worker is closed. |
| Optional HTTP/HTTPS host access | The user chooses the Open WebUI server. Request its origin at setup; no blanket browsing access is granted at install. Gmail attachment reads remain in the active tab under normal browser CORS. |

All executable code is bundled locally. Model output and captured text are data, not downloaded code. Server URL/model discovery does not add another AI provider SDK or extension-operated service.

## Privacy disclosures and unresolved store gates

The [privacy policy](PRIVACY.md) is generated from `src/privacy.js`, the same text shown in offline Help. The statement that the developer receives no telemetry does **not** mean the extension handles no user data. It handles authentication information, website content, personal communications and source URLs, and selected material can contain identifying or other sensitive information. Complete the dashboard categories against the final behavior, including the kinds of information screenshots/documents may contain. Disclosures must match the policy and the actual build.

Before any store submission:

1. The owner has verified workplace use and authorized the public downstream repository. `src/publication.js` uses the approved real GitHub destination for the homepage and Help source/issues/releases links. Recheck those links in the final store build; never bundle a private forge URL.
2. The [public privacy policy](https://github.com/kylie-grace/share-to-openwebui/blob/main/docs/PRIVACY.md) and [support tracker](https://github.com/kylie-grace/share-to-openwebui/issues) are available through GitHub. Recheck anonymous access and review the policy under the publisher's actual identity and practices before submission. No support email or legal identity is invented here.
3. Resolve secure transport for the store build. The current unpacked extension deliberately supports user-configured HTTP servers under the original requirements, and warns that HTTP exposes keys/content. Google's user-data guidance requires secure transmission using modern cryptography. Do not submit this as an HTTPS-only build or claim full store compliance. Decide and implement a store transport policy, verify any local-only exception with the policy, and test it before submission. This pass preserves existing HTTP compatibility.
4. Register/verify the actual publisher account and any required account/security/trader details through the dashboard. The owner handles credentials, registration/payment and publication approvals.
5. Test current Chrome itself, the work Mac and managed-browser installation policy, plus a supported-server matrix beyond 0.12.3. Verify real non-sensitive Gmail cards/downloads, accessibility and failure recovery. Reviewers may need a separate synthetic demo account/server; never supply the homelab key, private infrastructure or actual messages.
6. Upload only after these gates and explicit approval. Prefer deferred/manual publication after review. A local upload candidate is not an approved or live store listing.

## Packages and identity

`npm run package` prepares three deterministic ZIPs and a checksum file:

- `share-to-openwebui-VERSION.zip`: enclosed extension directory for the existing Load unpacked workflow.
- `share-to-openwebui-VERSION-source.zip`: complete public source, excluding private configuration, internal maintainer notes and previous development history.
- `share-to-openwebui-VERSION-store.zip`: upload **candidate**, with `manifest.json` at the archive root as the store requires. It contains the same runtime, including its current transport policy. It is not permission to upload or publish.

`npm run verify:package` checks all three. Store packaging adds no new dependency or permission. The store's item identity/public key must be reconciled when the owner creates the item; do not assume the current unpacked extension ID can be carried over automatically. Existing unpacked releases retain their fixed key and settings. A future store install may need server/key/model configuration again. No credential export or automatic migration is introduced.

## Prepared images

`npm run test:ui` renders the actual production UI in installed Brave with synthetic browser/server data. Versioned assets in `docs/images/vVERSION/` include:

- `store-popup.png`, `store-extras.png`, `store-settings.png`: 1280×800 listing screenshots, with no real account, key, message or internal server.
- `store-icon.png`: 128×128 PNG; the 128px icon has additional transparent padding for the store.
- `store-tile.png` and original `store-tile.svg`: 440×280 optional promotional image using the project's own share symbol.
- README screenshots for the popup, options, first-run setup and offline Help.

The mail backdrop is a clearly labeled synthetic example; the popup uses production HTML/CSS/JS with synthetic browser/server APIs. It is not evidence of real Gmail compatibility. Inspect the assets and store preview again at upload time; re-render screenshots after a visible UI change instead of reusing stale images.

## Official references

- [Prepare the extension and root-level ZIP](https://developer.chrome.com/docs/webstore/prepare)
- [Store screenshots, icon and promotional dimensions](https://developer.chrome.com/docs/webstore/images)
- [User data, local processing, privacy and secure handling](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq)
- [Single purpose and permission justifications](https://developer.chrome.com/docs/webstore/cws-dashboard-privacy)
- [Listing accuracy](https://developer.chrome.com/docs/webstore/program-policies/listing-requirements)
- [Development and store extension identity](https://developer.chrome.com/docs/extensions/reference/manifest/key)
- [Updates and deferred publication](https://developer.chrome.com/docs/webstore/update)
