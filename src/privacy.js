// Single source for the bundled Help policy and generated public Markdown policy.
export const privacyUpdated = '2026-12-09';
export const privacySections = [
  { title: 'Purpose and data you choose', paragraphs: [
    'Share to Open WebUI captures browser content only after an explicit toolbar, shortcut or context-menu action. Depending on your choices, this can include page titles and source URLs, selected text, webpage text, displayed email messages and drafts, screenshots, and selected attachment filenames and bytes. Such content can contain personal information or confidential communications. The extension does not continuously monitor browsing or read your full browser history or mailbox.',
    'The extension also handles the Open WebUI URL, personal API key, model choices and prompt settings you provide. An API key is an authentication credential. No account with the extension developer is required.'
  ] },
  { title: 'Where information goes', paragraphs: [
    'Content extraction happens locally. When you press Share, the chosen content, instructions and files go directly from your browser to the Open WebUI server you configured. The API key is sent only to that server for authentication. Connecting or refreshing models also contacts that server.',
    'If you select native Gmail attachments, the extension reads those specific files through Gmail’s normal attachment download path when Share is pressed. It does not request Google OAuth, read cookies through an extension API, or download other mailbox messages. Drive links and browser-blocked downloads need a copy you choose through the file picker.',
    'The extension sends no captured content, credentials or usage telemetry to its developer, analytics services or advertising networks. Your chosen Open WebUI server may use external AI providers, filters or integrations; those services and their retention are controlled by you or your server administrator. A self-hosted interface does not by itself mean that model processing stays local.'
  ] },
  { title: 'Local storage and retention', paragraphs: [
    'Connection credentials and preferences are stored in local extension storage in your browser profile, never browser-synchronized storage. This is not an encrypted credential vault: someone with sufficient access to the profile can recover the key.',
    'Unsubmitted captures, instructions and selected files stay in memory and are discarded when their popup closes. After submission, the background worker retains them in memory only while delivering them. Captured content, attachment bytes and model responses are never saved in extension storage. Session storage holds submission status, timestamps and conversation/message identifiers, including the configured server and model; successful status clears after about 30 seconds, while failures remain until dismissed or the browser session ends.',
    'Conversations, responses and uploaded documents are retained by Open WebUI according to that server’s policies. An interrupted or failed share can leave a saved chat or uploaded file on the server. Clearing extension status or uninstalling the extension does not delete server data.'
  ] },
  { title: 'Your controls and deletion', paragraphs: [
    'You can review the text and screenshot preview before sharing. Screenshots may contain everything visible in the tab. Attachments are off by default and no file is selected automatically. Right-click sharing sends immediately with default instructions; use the popup for a preview.',
    'Use Forget server & key in Settings to remove saved credentials/preferences and the configured server’s site permission. Revoke unused API keys in Open WebUI. Delete unwanted conversations and files through Open WebUI. Removing the extension normally removes its browser storage, but browser/profile backups and the configured server may retain copies under their own policies.'
  ] },
  { title: 'Security and permissions', paragraphs: [
    'Temporary active-tab access is used to read content or take a visible-tab screenshot after your action. Optional site access is requested for the server you configure. Storage, scripting, context menus and alarms support preferences, explicit capture and background status. No extra host access is requested for the Help page.',
    'Use HTTPS for your server. The unpacked version also permits HTTP servers for user-controlled environments; HTTP exposes credentials and content in transit. Browser certificate and CORS protections are never bypassed.',
    'Source/link/image URL query strings, fragments and embedded credentials are removed from the capture where supported. URL paths and page text can still contain private information. Captured content and attachments are treated as untrusted data; the extension does not enable action tools, send emails or execute commands from captured material. Model prompt injection and administrator-controlled server behavior cannot be eliminated by an extension.'
  ] },
  { title: 'Limited use and support', paragraphs: [
    'Information is used only to provide the share and connection features described here. It is not sold, used for advertising, used to build personal profiles, or transferred for unrelated purposes. The extension developer has no automatic access to your captured content or server account.',
    'Help, version details and troubleshooting are bundled and work offline. Project links, when available, open only when clicked and are subject to the hosting site’s policies. For support or privacy questions, use the project’s repository or the support destination on its download/store page. Provide synthetic examples and the version numbers; never post API keys, real messages or private server addresses in public issues. Information you voluntarily submit to a support site is retained by that site under its policies.'
  ] },
  { title: 'Policy changes', paragraphs: [
    'Changes to data handling will be described in an updated policy and release notes. This policy describes the extension; your browser, Open WebUI server and chosen model providers have separate policies. The project is independent of Open WebUI, Brave and Google.'
  ] }
];
