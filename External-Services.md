# FernEngine External Services

| Service | URL | Where used | Why it is used |
|---|---|---|---|
| **TurboWarp Trampoline** | https://trampoline.turbowarp.org | Editor, fullscreen, embed, credits, player, and DNS prefetch links | Fetches project metadata, studio project lists, thumbnails, user avatars, and proxies Scratch project data. |
| **Scratch Projects API** | https://projects.scratch.mit.edu | Shared editor/storage configuration and project-loading code | Downloads project JSON and project assets that are created on or linked to Scratch. |
| **Scratch Assets API** | https://assets.scratch.mit.edu | Shared editor/storage configuration and asset-loading code | Downloads sprites, costumes, sounds, and other Scratch project assets. |
| **Scratch Cloud Variables** | https://device-manager.scratch.mit.edu | Cloud-variable fallback and project information UI | Used for Scratch-compatible cloud-data behavior and related documentation links. |
| **Scratch Text-to-Speech** | https://synthesis-service.scratch.mit.edu | Built-in text-to-speech extension in the editor bundle | Generates spoken audio from text. |
| **TurboWarp Cloud Variables** | wss://clouddata.turbowarp.org | Main render configuration | Provides the WebSocket cloud-variable server for projects. |
| **TurboWarp Cloud Variables (alternate)** | wss://clouddata.turbowarp.xyz | Project configuration compatibility and cloud-variable code | Alternate TurboWarp cloud-variable endpoint. |
| **TurboWarp Desktop** | https://desktop.turbowarp.org | Editor desktop-app menu or link | Opens the TurboWarp desktop application page. |
| **TurboWarp Packager** | https://packager.turbowarp.org | [packager.html](packager.html) | Receives project packaging requests and provides the external packager interface. |
| **TurboWarp Documentation** | https://docs.turbowarp.org | Editor help and information links | Provides documentation for URL parameters, cloud variables, translation, and unshared projects. |
| **TurboWarp Extension Repository** | https://extensions.turbowarp.org | Bundled extension references | Hosts external extensions and their resources. |
| **PenguinMod** | https://penguinmod.com | Links and legacy/project compatibility code | Connects FernEngine to PenguinMod services and project ecosystem features. |
| **PenguinMod Studio** | https://studio.penguinmod.com | Packager metadata and built-in extension icons | Hosts PenguinMod Studio tools and assets. |
| **PenguinMod Extension Repository** | https://extensions.penguinmod.com | Built-in extension library | Hosts extension URLs and extension artwork. |
| **PenguinMod Library** | https://library.penguinmod.com | Project and asset-library integration | Provides PenguinMod library resources. |
| **PenguinMod Home** | https://home.penguinmod.com | Community/site links | Links to PenguinMod's home service. |
| **PenguinMod Documentation** | https://docs.penguinmod.com | Built-in extension documentation links | Hosts documentation for PenguinMod extensions. |
| **PenguinMod Storage** | https://storage-ext.penguinmod.com | Asset and extension compatibility code | Provides external storage resources. |
| **PenguinMod Image Size API** | https://pm-bapi.vercel.app | Shared vendor/editor bundle | Determines costume image dimensions so images display correctly. |
| **CattyMod Extensions** | https://cattymod.app | Built-in extension entries | Hosts Python and JavaScript extension scripts and icons. |
| **GitHub API** | https://api.github.com | Editor, player, and fullscreen commit display | Fetches the latest FernEngine repository commit. |
| **GitHub Pages / repository hosting** | https://github.com and https://github.io | Source links and repository pages | Hosts the repository, project links, sponsor links, commit links, and static GitHub Pages assets. |
| **Ko-fi Donations** | https://ko-fi.com | Editor Ko-fi widget and donation links | Lets users support FernEngine and load the donation interface. |
| **Ko-fi CDN** | https://storage.ko-fi.com | [js/kofi-topbar.js](js/kofi-topbar.js) and [js/kofi.js](js/kofi.js) | Serves Ko-fi widget scripts, styles, icons, and fonts. |
| **Elfsight Cookie Consent** | https://elfsightcdn.com | [index.html](index.html) | Loads the Elfsight cookie-consent widget. |
| **Google Gemini API** | https://generativelanguage.googleapis.com | [static/other/TurboGemini.js](static/other/TurboGemini.js) | Sends prompts directly to Google Gemini when the user provides an API key. |
| **Ruby Team Gemini Proxy** | https://api.rubyteam.tech | [static/other/TurboGemini.js](static/other/TurboGemini.js) | Provides a proxy route for Gemini text generation. |
| **Piston Code Execution API** | https://emkc.org | [static/other/FernEngineCSharpBridge.js](static/other/FernEngineCSharpBridge.js) | Compiles and runs C# code submitted through the unsandboxed extension. |
| **Wikipedia API** | https://<language>.wikipedia.org | [static/other/PenguinPedia.js](static/other/PenguinPedia.js) | Searches articles and retrieves summaries, images, categories, revisions, and external links. |
| **Google Fonts** | https://fonts.googleapis.com | Ko-fi widget stylesheet configuration | Supplies the DM Sans font used by the donation widget. |
| **DerpyGamer TTS API** | https://gextapi.derpygamer2142.com | [FernSearch.html](FernSearch.html) | Provides an alternate text-to-speech endpoint in the packaged/search page. |
| **Better Stack Status Monitoring** | https://incidents.betterstack.com | [README.md](README.md) | Displays the service-status badge and status page. |
| **FernEngine Hosting** | https://lorenzo.nya.je | Custom editor links and image references | Hosts FernEngine itself and page-specific assets. |
| **FernEngine Embedded Game Hosting** | https://html5.gdata1.com | [scrooch3/ultrakill-prelude.js](scrooch3/ultrakill-prelude.js) | Loads an externally hosted embedded game. |
| **jsDelivr CDN** | https://cdn.jsdelivr.net | Packed/search-page dependencies | Loads third-party JavaScript resources referenced by packaged content. |
| **YouTube** | https://www.youtube.com | Addon dev-tools help panel | Links users to tutorial videos. |
