# Install in Brave on Windows or macOS

1. Download the versioned extension ZIP (not the source ZIP).
2. Extract it into a permanent folder. Keep the enclosed `share-to-openwebui` directory: Brave loads the extension from that location.
3. Open `brave://extensions` and enable Developer mode, if your organization permits it.
4. Click **Load unpacked** and select the `share-to-openwebui` folder containing `manifest.json`.
5. Pin **Share to Open WebUI** from Brave's extensions menu.
6. Open its Settings. Enter your Open WebUI base URL and personal API key.
7. Click **Connect & refresh models** and grant access to the configured server. Select your default model, optionally set default instructions, and save.
8. Return to a normal webpage, click the toolbar icon, review the capture if desired, then click **Share to Open WebUI**.

New installations show **Set up connection** before capturing anything. The popup’s **? Help** link and Settings’ **Connection help / Help & privacy** links open bundled guidance, including API-key steps, troubleshooting and version details. Help works offline and does not send diagnostics or contact your server.

No Node.js, Python, Git, Docker, or build step is required to use the release. The same package works on either operating system. Runtime settings contain no development-machine paths or fixed server/model values.

The default keyboard shortcut is Ctrl+Shift+Y on Windows and Command+Shift+Y on macOS. Change it at `brave://extensions/shortcuts` if it conflicts with another shortcut. Right-click sharing sends immediately using your default instructions; use the toolbar popup when you want to preview first.

Auto prefers selected text, then an active Gmail thread, then the document's main content. Markdown mode still uses the Gmail extractor on Gmail to avoid capturing the inbox. Selection captures text only. Screenshot captures the current tab's visible viewport, not the full page. Pick a model that supports images for screenshots. Unknown vision capability does not prove image support; the server/model may reject the request.

Sharing does not depend on an existing Open WebUI tab. The popup may close while generation continues. The toolbar badge shows pending, completed, or failed status; reopen the popup for the saved conversation link. **Shared** means the server acknowledged background generation; **Response saved** means the stored assistant message reports completion.

Successful status and the checkmark clear automatically about 30 seconds after the response is confirmed saved. Errors remain until dismissed. If the computer sleeps, cleanup may wait until it wakes. Conversations stay in Open WebUI history when extension status clears.

In Gmail, click **Expand thread** to display the entire loaded conversation and refresh its preview before sharing. This invokes Gmail's own Expand all control; it does not send email, edit drafts, or share automatically. Existing selected text is bypassed for this explicit whole-thread capture. To capture one message instead, select its text and use Selection. Hidden quoted text stays excluded. Attachments require the separate option below. If the native control cannot be identified, expand manually (or use Gmail's `;` shortcut with keyboard shortcuts enabled) and click Refresh capture. Current automatic control recognition expects English labels.

## Model and optional context

Open **Model & extras** beside the preview. **Default** uses Settings; **Other model…** reveals a dropdown loaded from your server. This choice lasts only while the popup is open and never changes your saved default. A model removed or unavailable on the server fails clearly before a conversation is created.

**Include a screenshot with the text** adds the current visible viewport to the captured Markdown or selection. Review both under Preview. Changing capture mode or refreshing captures the screenshot again; this may clear Gmail attachment selections, so choose files after the capture is ready. Screenshot mode already captures an image and hides the extra checkbox.

In Gmail, check **Include attachments**, then select specific files from expanded messages. Nothing is preselected or downloaded in the background. Selected native attachment cards are read only when you press Share. Drive links, missing cards and blocked downloads need a copy downloaded through Gmail first: choose it with **Choose downloaded files…**. The extension does not download Drive files, bypass CORS, request Google OAuth or access other mailbox messages. Unchecking attachments clears the chosen files; closing the popup discards all unsubmitted selections.

The limit is **5 files / 10 MB combined**. Supported extensions: `.pdf`, `.docx`, `.xlsx`, `.pptx`, `.txt`, `.md`, `.csv`, `.json`, `.png`, `.jpg`, `.jpeg`, `.webp`, `.gif`. Server limits and available document parsers still apply; encrypted, scanned or damaged files may fail. Images require vision; documents require file context. Known disabled model capabilities are rejected, and unknown capabilities are left to the server. Documents use full extracted context, so large files can exceed the model's context window.

Open WebUI retains uploaded documents in its file storage under your account. Failed or interrupted shares can leave uploaded files there even if a chat was not created. Review Open WebUI Files before retrying or removing unwanted uploads. Extension storage never retains file bytes or a local copy of the conversation.

## Different server

Open Settings, replace the server URL/key, connect, select a model available to that account, and save. The previous saved server permission is removed when switching origins. Credentials use local browser storage, never browser sync. API-key endpoint restrictions must permit model discovery, version checks, chat creation/read, and chat completions. Documents additionally need `POST /api/v1/files/` and `GET /api/v1/files/{id}/process/status`. Use HTTPS; plain HTTP exposes the key and content on the network.

Custom model instructions and knowledge are handled by Open WebUI. This extension disables tools and optional action features. It never sends emails or executes page instructions. Administrator-installed server filters, pipes, or provider integrations remain under the server administrator's control.

## Upgrade

Keep the same permanent extension folder. Replace its files with the new release, then click **Reload** on the extension card at `brave://extensions`. A fixed public manifest key preserves the current unpacked extension identity across package paths and operating systems. Settings stay with that browser profile. Do not remove the extension first: removal normally deletes its storage. Settings do not automatically transfer to another machine. A future store installation may have a different extension ID and require configuration again; migration is not yet promised.

Use the ordinary versioned extension ZIP for these steps. A `-store.zip` asset is a future upload candidate with a root-level manifest, not a published or approved store installation. It has outstanding submission requirements documented in the source repository.

## Troubleshooting

- Restricted browser pages, cross-origin frames, PDF viewers, canvas-only apps and pages with closed shadow roots may need manual selection or a screenshot. Local file capture is intentionally unsupported.
- Gmail captures expanded bodies, visible quoted text, displayed sender/recipient metadata and inline drafts. Expand what you want first. Collapsed messages and hidden quotes are excluded; files are opt-in under Model & extras. Gmail changes its DOM; always review important captures.
- A server error may leave the captured source saved in a chat. Open that chat before retrying, especially after a network interruption, to avoid duplicate requests. The extension never automatically restarts generation.
- If your server cannot acknowledge a background task, the extension reports incompatibility instead of claiming a disposable completion was saved. Current validation details are in `docs/TESTING.md` in the source repository.
- Closing the whole browser before the server acknowledges submission can interrupt delivery. After acknowledgement, generation belongs to the server; a server restart or provider failure can still stop it.
- Use **Forget server & key** to remove saved settings and server access. Revoke unwanted keys in Open WebUI as well.
