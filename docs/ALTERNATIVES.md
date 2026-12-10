# Existing alternatives and project scope

Reviewed 9 December 2026. Browser-to-Open-WebUI sharing is an existing idea. This project is an original, focused implementation; it does not claim to be the first Open WebUI browser extension or the only way to preserve conversations. The descriptions below reflect the projects' published listings, not an independent installation/security audit of each product.

| Project | Published focus | Relationship to this project |
| --- | --- | --- |
| [OpenWebUI Context Menu](https://chromewebstore.google.com/detail/openwebui-context-menu/gajjhdfmmlgfheccabafeinipgoonllm) | Custom right-click prompts using selection/page context. | Closely related sharing workflow; confirms the category already exists. |
| [Open WebUI Assistant](https://chromewebstore.google.com/detail/open-webui-assistant/alojhgbfgnfdmclldiecnadgkpifbego) | Text actions, side-panel chat, email assistance and broader workflows; listing includes free and paid features. | Broader browser assistant. This project keeps one share workflow and no extension chat frontend. |
| [NEURA for Browser](https://chromewebstore.google.com/detail/neura-for-browser/jmekjnkijcpeanbdpahmhadodlnelfij?hl=en) | Open WebUI workspace beside webpages, contextual conversations, history, knowledge and tools. | Existing Open WebUI/context/history integration; persistent conversations are not a unique category claim. |
| [Page Assist](https://github.com/n4ze3m/page-assist) | Browser UI for locally running models. | Earlier architectural review favored reusing its extraction dependency, Defuddle, while retaining a smaller product scope. No Page Assist code was copied. |
| [OpenSidekick](https://github.com/esterhuizen/opensidekick) | Provider-agnostic browser agent and automation. | Different scope; no agent, provider SDK or automation platform is included here. |

Share to Open WebUI concentrates on selected text or clean Markdown, scoped Gmail threads/drafts, explicit selected files and optional viewport images. It submits to the user's existing Open WebUI, asks that server to generate in the background, and retains the result in normal history. There is no separate backend, extension history, telemetry, side panel or provider account.

The useful distinction is the constrained workflow and its implementation choices, not a claim of market novelty. The exact combination may appeal to people who already use Open WebUI and want a small capture-and-share tool. The owner's successful work installation is useful feedback; compatibility beyond the tested environments is still stated explicitly.

See [the original dependency/license review](DECISIONS.md) and [testing limits](TESTING.md). No code or branding assets from these newly reviewed competitors were incorporated.
