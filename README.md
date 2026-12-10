![Share to Open WebUI — your content, your server](docs/images/v0.5.1/banner.svg)

# Share to Open WebUI

**A smart share button for your existing Open WebUI.** Capture a webpage, selected text, a Gmail thread or a screenshot. Add instructions, click Share, and find the response in your normal chat history.

Built for Brave and Chromium. Manifest V3 · Vanilla JavaScript · MIT · No telemetry.

[Download the extension](https://github.com/kylie-grace/share-to-openwebui/releases/latest) · [Report an issue](https://github.com/kylie-grace/share-to-openwebui/issues) · [Privacy policy](docs/PRIVACY.md)

Created with [Codex](https://github.com/codex), with product direction and acceptance testing by the maintainer. Agent-authored implementation, documentation and release preparation are credited to Codex; third-party code retains its original notices.

Requires an existing Open WebUI server, a personal API key and an available model. The **? Help** button includes setup, troubleshooting, privacy and version details, and works offline.

<p><img src="docs/images/v0.5.1/popup-light.png" width="390" alt="Version 0.5.1 black-and-white light popup showing a synthetic Gmail thread, Expand thread and Model & extras"> <img src="docs/images/v0.5.1/popup-dark.png" width="390" alt="Version 0.5.1 black-and-white dark popup"></p>

*Version 0.5.1: black-and-white light and dark themes. Production interface rendered in Brave with synthetic demo content. No private account, server or captured email is shown.*

## From page to conversation

1. Click the toolbar button. Auto chooses your selection, the displayed Gmail thread or the page's main content.
2. Optionally add instructions or pick a customizable quick prompt. Expand the preview when you want to check the capture.
3. Click **Share to Open WebUI**. Close the popup and keep reading; Open WebUI generates and saves the response. Its success checkmark and popup status clear automatically about 30 seconds after completion; errors stay visible.

You can open the saved conversation from the popup, or have it open automatically. No Open WebUI tab needs to be open during sharing. The extension has no chat frontend, backend service or conversation history of its own.

**Need a different model or more context?** Open the discreet **Model & extras** control. Keep your saved default, or choose **Other model…** to reveal your server's model list. Optionally include the visible-tab screenshot with your text. In Gmail, **Include attachments** reveals an unchecked file checklist; choose only the files you want. Extras start off each time you open the popup, and model overrides never change Settings.

<details><summary>See model and attachment options</summary>

<img src="docs/images/v0.5.1/share-options.png" width="350" alt="Other model dropdown and optional screenshot; Include attachments reveals an unchecked-by-default checklist with one explicitly selected synthetic file">

</details>

## Install

Download the versioned **extension ZIP** (`share-to-openwebui-VERSION.zip`) from [Releases](https://github.com/kylie-grace/share-to-openwebui/releases/latest), extract it to a permanent location, and choose **Load unpacked** at `brave://extensions` with Developer mode enabled. Select the enclosed `share-to-openwebui` folder, then pin the extension. The source and store-candidate ZIPs are separate developer artifacts.

Open Settings, enter your Open WebUI URL and personal API key, click **Connect & refresh models**, approve access to that server, select a default model, and save. That's it. No Node.js, Python, Git or build tools are needed to use the release.

The same package is prepared for Windows and macOS. See the [installation, configuration and upgrade guide](docs/INSTALL.md). Managed browsers may restrict unpacked extensions. Open WebUI **0.12.3** is integration-tested; [compatibility and limits](docs/TESTING.md) are explicit.

<details><summary>See the connection and settings screen</summary>

![Version 0.5.1 monochrome settings with an example server, hidden demo key and dynamic models](docs/images/v0.5.1/settings.png)

</details>

## Capture what matters

<details><summary>New here? See first-run setup and offline Help</summary>

<img src="docs/images/v0.5.1/first-run.png" width="390" alt="First-run setup with one Set up connection button; no content captured before configuration">

![Bundled Help with connection steps and version information](docs/images/v0.5.1/help.png)

</details>

| Mode | Captures |
| --- | --- |
| **Auto** | Meaningful selected text first, then an active Gmail thread, then main-document Markdown and displayed DOM fallback. Optional screenshot fallback is off by default. |
| **Markdown** | Clean document content, including content outside the visible viewport. Headings, lists, tables, links and code are preserved where practical. |
| **Selection** | Selected text only, including editable text fields. Password fields are excluded. |
| **Screenshot** | The current tab's visible viewport. Requires a vision-capable model. |

Gmail capture includes displayed sender/recipient details, timestamps, expanded message bodies, visible quotes and the inline **unsent draft**, in order. It excludes the surrounding inbox and unrelated drafts. Click **Expand thread** to ask Gmail to expand the displayed conversation and refresh the preview. It uses Gmail's native control, leaves drafts unchanged, and never shares automatically. For one specific message, select its text and use Selection. Hidden quotes stay excluded; attachments require a separate opt-in. No Gmail API, Google OAuth or mailbox-wide access is required. Expansion currently recognizes English-labeled native controls; unavailable controls produce guidance instead of clicking unknown elements. Real Gmail layout variations still need validation.

Attachment sharing supports up to **5 files / 10 MB total**: PDF, modern Office documents, text/Markdown/CSV/JSON and PNG/JPEG/WebP/GIF images. Documents use your Open WebUI's file processing; images and screenshots need a vision model. Only selected native Gmail attachment cards are fetched when you press Share. For Drive links, unsupported layouts or browser-blocked downloads, download the file in Gmail and use **Choose downloaded files…**. Uploaded documents remain subject to Open WebUI's file retention, including after a failed share.

Customizable quick prompts, default instructions, a configurable keyboard shortcut and right-click sharing keep repeat tasks fast. Right-click sharing sends immediately with your default instructions; use the popup to preview first.

## Private by design

- Local extraction, only after your action. Captured content goes directly to the server you configure; selected Gmail files are read through Gmail's normal attachment download path.
- No analytics, remote executable code or third-party content processing introduced by the extension.
- Temporary active-tab access; optional host access requested for your configured server origin.
- Keys stay in local browser storage, never sync. Captures, attachment bytes, screenshots and model responses are not persisted in extension storage.
- Source/link/image URLs omit credentials, query strings and fragments. Paths and page text can still contain private information.
- Plain-text previews and separate user/source prompt boundaries. Tools and external-action features are disabled by the extension.

Browser local storage is **not an encrypted credential vault**. Use HTTPS and an appropriately restricted personal key. Prompt boundaries cannot eliminate model prompt injection; server-defined filters and pipes remain under the server administrator's control. See [SECURITY.md](SECURITY.md).

Read the [privacy policy](docs/PRIVACY.md) for data flow, local storage, server retention and deletion controls. The configured server may use an external model provider; a self-hosted interface does not guarantee local inference. Help does not contact the server or send diagnostics.

## Build and contribute

```sh
npm ci
npm test
npm run build
npm run audit:public
npm run package
```

Node.js 22+ is required for development only. The unpacked runtime is `dist/share-to-openwebui/`; `releases/` receives deterministic runtime/source ZIPs, a separate root-manifest store upload candidate, and SHA-256 checksums. Dependencies are pinned and runtime libraries are bundled locally. The public manifest key is installation metadata that preserves the current unpacked extension identity, not a credential. Future store identity/migration needs separate verification.

Read [CONTRIBUTING.md](CONTRIBUTING.md) for Brave UI tests, real-server validation and storage isolation. CI checks and packages source; it does not publish releases or contact a private Open WebUI server.

## Built on good prior art

Content extraction uses [Defuddle](https://github.com/kepano/defuddle), bundled locally under MIT. The project also reviewed cpdown, Obsidian Web Clipper, Mozilla Readability, Page Assist, InboxSDK and Open WebUI before choosing a small standalone extension. No code was copied from those other projects. See [architectural decisions and the upstream review](docs/DECISIONS.md), [reviewed revisions](docs/upstream-revisions.json), [third-party notices](THIRD-PARTY-NOTICES.txt), [changelog](CHANGELOG.md) and [license](LICENSE).

An independent project; not affiliated with or endorsed by Open WebUI, Brave or Google.

Related extensions already exist. This project offers a deliberately small share workflow; it does not claim to be the first of its kind. See the [alternatives review](docs/ALTERNATIVES.md). Chrome Web Store distribution is a future option: [listing draft, prepared images and outstanding submission gates](docs/STORE-PREPARATION.md). No store listing or approval is claimed.
