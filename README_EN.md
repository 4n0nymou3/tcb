<div align="center">

[فارسی](README.md) | [**English**](README_EN.md)

</div>

<div align="left" dir="ltr">

# Tunnel Config Builder (TCB) v1.15.0

A tool for building VLESS and Trojan configs and the Telegram Web Proxy setup package for Cloudflare Workers and Cloudflare Pages — no VPS or personal server required

## Overview

Tunnel Config Builder is a web-based tool that lets you build VLESS and Trojan configs at no cost, using only the free Cloudflare Workers or Cloudflare Pages service, and also generate the package and settings needed to set up a Telegram Web Proxy. Building the configs and the Telegram proxy settings happens right on this page, and the Cloudflare deployment guide is included in this README.

## Features

- Simultaneous support for both VLESS and Trojan protocols on a single Worker or Pages project — with the option to enable only VLESS, only Trojan, or both at once
- **Support for deploying on Cloudflare Pages alongside Cloudflare Workers** — the exact same code runs on both services; for Pages, simply upload the ZIP file containing `_worker.js` through Cloudflare Pages' direct upload option
- Direct build and download of the Worker file, or the dedicated Pages ZIP file, both with the Token (VLESS) and Password (Trojan) embedded
- **Fallback Domain**: when set, unauthorized visitors who open the Worker/Pages address directly see the content of a real domain of your choice instead of a blank response
- Automatic UUID and Password generation, or use your own custom values
- Support for TLS ports: 443, 8443, 2053, 2083, 2087, 2096
- Support for WebSocket ports without TLS: 80, 8080, 8880, 2052, 2082, 2086, 2095 (Worker deployment only; Cloudflare Pages permanently and completely lacks support for these ports)
- Support for multiple IPs and domains at once
- TLS Fingerprint selection from 10 options to bypass DPI
- WebSocket Path selection
- Optional XHTTP transport (`stream-one`, VLESS over TLS, custom domain with gRPC turned on) for the link, Xray and Clash/Mihomo outputs, besides the default WebSocket
- DNS queries sent to Cloudflare's own resolvers (1.1.1.1, 1.0.0.1 and the security/family variants) are answered by the Worker through DNS over HTTPS instead of a direct connection
- Fragment settings to counter deep packet inspection filtering
- Advanced JSON settings: Fake DNS, IPv6, Allow LAN, TCP Fast Open, Log Level, Local DNS, Remote DNS / DoH
- ECH support to encrypt the Client Hello and hide the SNI from DPI systems
- Configurable routing rules: select Iran, China, and Russia for direct routing (Bypass), and select the Ads, Porn, QUIC, Malware, Phishing, and Cryptominers categories for blocking; both groups apply simultaneously across all three output formats (Xray, Sing-box, Clash)
- **Bypass Sanctions**: direct routing for sanctioned services (OpenAI, Google AIs, Anthropic, xAI, Microsoft, Oracle, Docker, Adobe, Epic Games, Intel, AMD, Nvidia, Asus, HP, Lenovo) using a configurable anti-sanction DNS (default: 178.22.122.100), even if your outbound IP is detected as Iranian
- **Custom Routing Rules**: two text boxes for entering your own domains/IPs/CIDRs to directly Bypass or Block, independent of the built-in categories above
- User-editable Observatory Settings (leastPing/leastLoad interval, mode, sampling, timeout) for the Xray core
- Chain Proxy — the ability to chain TCB configs to an external server (VLESS, Trojan, Shadowsocks, SOCKS5, or HTTP) to keep the outbound IP fixed, across all three JSON output formats (Xray, Sing-box, Clash)
- JSON config dedicated to the Xray core, based on the latest known structure and rules of that core (including advanced Finalmask/Fragment)
- Simultaneous generation of configs in four formats: VLESS/Trojan link, JSON for the Xray core (with least-ping support), JSON for Sing-box, and JSON for Clash / Mihomo
- Smart config naming: each config's name is automatically determined by its transport (WS or XHTTP), its state (Normal, Fragment, or ECH), and its deployment type (Worker or Pages), and applied consistently across all three JSON/YAML output formats (Xray, Sing-box, Clash) as well as the downloaded file names; the names of single link-format configs also carry details such as the protocol, TLS or non-TLS, the address type (IPv4, IPv6, or domain), and the Fingerprint; you can also set a custom name for your config if you'd like
- Export and import of all page settings as a single file, for backup or quick settings transfer
- One-click dedicated QR Code display for each config — generated fully offline with no external service or API required
- Unique naming for every single link-format config (including protocol, IP number, and port) so no two configs share the same name
- A "🔄 Clear All & Start Over" button for instantly restoring the panel to its initial state and securely wiping all entered information — suited for use on public or shared computers
- Step-by-step guide for connecting a custom domain to the Worker (entirely through Cloudflare's official dashboard, with no token or extra setup required in TCB)
- **Telegram WEB Proxy**: build a Telegram WEB proxy on Cloudflare Workers and Durable Objects alongside VLESS and Trojan, with no VPS; a ready-to-deploy package (Worker or Pages) is downloaded straight from the panel (guide: [Complete Telegram Web Proxy Guide](#complete-telegram-web-proxy-guide))

## Limitations

- **Voice/video calls (UDP)**: Cloudflare Workers currently only supports outbound TCP connections, not UDP. Because of this, like any similar tool built on Cloudflare Workers, UDP traffic (including Telegram voice/video calls or similar apps) doesn't work correctly through TCB configs. This is a fundamental limitation of the Cloudflare Workers platform itself, not something fixable by changing the Worker/Pages code.
- **Daily request limit**: The Cloudflare Workers free plan supports 100,000 requests per day. This is typically more than enough for personal or small-group use.
- **Telegram Web Proxy quotas on the free plan**: The Telegram proxy runs on Durable Objects, which have their own separate free-plan quotas: 100,000 requests per day and 13,000 GB-s of active duration per day. Each incoming WebSocket message counts toward requests at a 20:1 ratio, and duration is consumed for as long as a connection to Telegram's servers is open and transferring data. For light personal use these quotas are usually enough, but heavy media downloads and uploads (video, large files) or several people using the proxy at once can reach them; when that happens, Cloudflare rejects that type of operation with an error until 00:00 UTC, and Telegram connections may drop and reconnect. The Workers Paid plan (about $5 per month) has much higher limits.
- **DNS queries to Cloudflare resolvers**: the Worker answers DNS queries aimed at Cloudflare's own resolvers (1.1.1.1, 1.0.0.1 and the security and family variants) with DNS over HTTPS. To stay within the free-plan subrequest limit (50 per connection), each connection handles at most 40 DNS queries and is then closed; later queries run on a new connection.
- **Minimum client version for ECH**: ECH support in Sing-box and in Clash/Mihomo is relatively recent. If your Sing-box or Clash configs don't connect with ECH enabled, make sure your client is updated to its latest version.

## How to Use

### Step 1 — Create a Worker or Pages Project on Cloudflare

This step and Steps 2 to 4 are for building VLESS and Trojan configs by copying or uploading the code directly; they do not need GitHub. If you want the Telegram Web Proxy, go to the [Complete Telegram Web Proxy Guide](#complete-telegram-web-proxy-guide).

1. Go to [dash.cloudflare.com](https://dash.cloudflare.com) and sign in to your account. Creating a Cloudflare account is free.

2. **For a Worker:** in the dashboard open the **Workers & Pages** page → **Create application** → next to **Start with Hello World!** click **Get started** → enter a name of your choice (English letters, digits and dashes) → **Deploy**. After deploying, the Worker address is shown in the form `name.subdomain.workers.dev`.

**For Pages:** open the **Workers & Pages** page → **Create application** → **Get started** → **Drag and drop your files** (as in Cloudflare's official documentation). If your dashboard shows the same option as a "Looking to deploy Pages? Get started" link at the bottom of that page, click that instead. Enter a project name; the project address will be `name.pages.dev` (if that name is already taken, Cloudflare adds a few random characters). You get the ZIP file from the tool in the next step and drop it on this same page.

### Step 2 — Configure the Token and Upload the Code

1. In the tool, generate a new Token, or enter your own custom UUID directly into the field. To use the Trojan protocol, generate a Password the same way, or enter your own custom value.

2. In the code section, select the **Worker** or **Pages** tab depending on which one you set up in Step 1.

3. **For a Worker:** copy the Worker code — which has already been automatically updated with your Token and Password — using the copy code button, or download the `worker.js` file with the download `.js` button. In the Cloudflare dashboard open that Worker's page → **Edit code** (top of the page) → delete the default code → paste the copied code → **Deploy**.

**For Pages:** click the "↓ Download ZIP" button to get the `tcb-pages-worker.zip` file (containing `_worker.js` with your Token and Password already embedded). Drop that same ZIP file, without extracting it, onto the "Drag and drop your files" screen and click **Deploy site**. The file inside the ZIP must be named exactly `_worker.js` at the root of the archive for Cloudflare Pages to run it as a full Worker, rather than serving it as a plain static JavaScript file. To update later: open the Pages project → **Create a new deployment** and drop the new ZIP. Note: a project created with Drag and drop cannot later be switched to Git integration.

4. Copy the address Cloudflare shows after deploying (something like `myworker.username.workers.dev` for a Worker, or `myproject.pages.dev` for Pages).

At any step, you can use the "📤 Export Settings" button to download a backup file of all settings entered on the page (Token, Password, selected protocols, Worker/Pages address, IPs, ports, Fingerprint, WebSocket Path, Fragment settings, advanced JSON settings, ECH, DNS, routing rules, Observatory Settings, Chain Proxy, and the config name). Use the "📥 Import Settings" button to load that same file back into the page so all settings are restored automatically.

The settings-file version is always identical to the app version (1.15.0). This button only accepts settings files exported from this very version of the panel (1.15.0). Files from any other version, older (even if manually edited) or newer, are always rejected, so an incomplete or mismatched set of settings can never be applied to the page by mistake. If you have an old settings file, you'll need to re-enter your settings manually in this version once, then export a fresh file.

### Step 3 — Build the Config

1. Enter the Worker or Pages address in the corresponding field.

2. Select the desired protocol(s) — VLESS, Trojan, or both.

3. Enter clean Cloudflare IPs in the corresponding box. Besides IPs, you can also use certain domains (e.g. chatgpt.com). Each line must be a single IPv4, IPv6, or domain (no port, no http); invalid lines are reported with an error message before any config is built, and duplicates are removed automatically. To find clean IPs, you can use the [Clean IP Scanner](https://github.com/4n0nymou3/Clean-IP-Scanner) tool.

4. Select the desired TLS and WebSocket ports.

5. Choose the TLS Fingerprint and the WebSocket Path.

6. If you'd like, enable Fragment settings and enter your custom values.

7. If you'd like, change the advanced JSON settings based on your needs.

8. Select the desired countries for direct routing and the desired categories for blocking; if you'd like, also adjust the Observatory Settings.

9. If you want a fixed outbound IP, enter your external server's config in the Chain Proxy box.

10. Click Generate Config.

### Step 4 — Use the Configs

- Import the generated configs (`vless://` and `trojan://` links) into v2rayNG or similar clients.
- Import the Xray JSON output config into Xray-compatible clients like v2rayNG to take advantage of least-ping mode. The Xray JSON config requires Xray core 26.12.22 or newer; if your client ships an older core, update it first.
- Import the Sing-box JSON output config directly into clients like Sing-box, Hiddify, or NekoBox.
- Import the Clash output config (downloaded with a `.yaml` extension) into Clash Meta / Mihomo clients like Clash Verge.

When you're done, especially if you're using a public or shared computer, be sure to click the "🔄 Clear All & Start Over" button so all your information is fully and securely wiped (full details in the [Clear All & Security](#clear-all--security) section).

## Complete Telegram Web Proxy Guide

Besides VLESS and Trojan configs, TCB builds the package and settings needed for a Telegram WEB proxy. It runs on Cloudflare Workers and Durable Objects and needs no VPS or personal server. Telegram traffic stays encrypted with Telegram's own encryption, and the Worker only forwards encrypted bytes. The VLESS and Trojan code is inside the same package (`tcb-worker.js`), so one Worker serves all three.

Unlike VLESS and Trojan, this package has several files and is not deployed by copy/paste into Edit code. The path is: download the ZIP from the panel → upload its files to a **private** GitHub repository → connect the repository to Cloudflare → set `TELEGRAM_SECRET`.

### Before You Start

- **Token and Password:** the package contains the VLESS/Trojan code with the Token and Password you enter in the panel. If you already built configs and want them to keep working, enter the same values; new values break your existing configs.
- **The repository must be Private:** the Token and Password are inside `tcb-worker.js`. Never put these files in a public repository.
- **A computer:** uploading folders to GitHub is easier from a desktop browser.
- **Worker or Pages?** If your address is `workers.dev`, follow the Worker path (Section 4). If your configs run on Pages and you want Telegram on the same `pages.dev` address, follow the Pages path (Section 5). Pages cannot create a Durable Object itself, so this case also needs a companion Worker named `project-name-telegram`.
- Both `workers.dev` and `pages.dev` addresses are supported; a custom domain is not required. If you have a custom domain you can use it too (see "Custom Domain" below).
- The Cloudflare and GitHub interfaces may differ slightly by account; option names in this guide follow their current official documentation.

### 1. Create a GitHub Account (if you don't have one)

1. Go to [github.com/signup](https://github.com/signup) (or click **Sign up** on github.com).

2. Enter your email, a password and a username, and complete the sign-up steps (including the "are you human" check). You can also sign up with Google or Apple.

3. GitHub sends a verification code to your email; enter it on the page. Without a verified email you cannot create a repository.

4. Enabling two-factor authentication (2FA) is recommended.

5. Sign in. If you already have an account, go straight to the next section.

Official guide: [Creating an account on GitHub](https://docs.github.com/en/get-started/start-your-journey/creating-an-account-on-github)

### 2. Create a Private Repository

1. In the upper-right corner of any GitHub page, click **+** and choose **New repository**.

2. In **Owner**, choose your account.

3. In **Repository name**, enter a name, for example `tcb-telegram`. Only English letters, digits and `.`, `-`, `_` are allowed.

4. Set **Visibility** to **Private**.

5. Do not turn on **Add a README file**, **Add .gitignore** or **Choose a license**. They are not required; leaving them off means the repository contains only the TCB package files and nothing extra can conflict with them.

6. Click **Create repository**. You will see an empty repository.

Each package (each Worker) needs its own repository. Never mix the files of two packages in one repository. Official guide: [Creating a new repository](https://docs.github.com/en/repositories/creating-and-managing-repositories/creating-a-new-repository)

### 3. Telegram Settings in the TCB Panel

Before downloading the ZIP you must know the real Worker or Pages address, because the Worker name and Hostname are built from it and written into `wrangler.toml`.

**For a Worker:** if you don't have a Worker yet, first create one following "Step 1" above, with any name (the Hello World template), and note its `name.subdomain.workers.dev` address. This Worker is only a temporary placeholder for the name and address; its code is replaced later by the GitHub package. This Worker's name must equal `name` in `wrangler.toml`; the panel takes it from the first part of the address (before the first dot).

**For Pages:** choose the Pages project name and enter the address as `name.pages.dev`. If Cloudflare turns out to give a different address after you create the project, enter the real address in the panel and download the ZIP files again.

1. In the panel, enter the Worker or Pages address in Step 2; enter or generate the Token and Password.

2. Select the **Worker** or **Pages** tab that matches your path.

3. Turn on **Enable Telegram WEB Proxy**. A new section opens and the single-file copy/download buttons are hidden (the VLESS/Trojan code is inside the package).

4. **Secret:** the panel generates a random Secret (32 hexadecimal characters). Use "↺ New" for a fresh one, or paste or type your own Secret (32 hexadecimal characters, with or without the `dd` prefix) directly into the box. While the value is invalid, the link and package download stay disabled, and the panel never replaces your value on its own. This Secret is not written into the ZIP.

5. **Random padding:** this option adds the `dd` prefix to the Secret. Each time you change it, the displayed Secret changes too, and you must enter that final value in Cloudflare and in Telegram.

6. **Hostname:** this is the address you entered in Step 2 (the custom domain if the custom domain option is on). Enter exactly this in Telegram, without `https://` and without a port. It is written into `wrangler.toml` as `TELEGRAM_HOSTNAME` and must equal the address Telegram connects to.

7. **Link:** you can copy the link that adds the proxy to Telegram (`https://t.me/webproxy?server=...&secret=...`).

8. Click the download button. For a Worker you get one file, `tcb-telegram-worker.zip`; for Pages you get two files, `tcb-pages-worker.zip` and `tcb-telegram-worker.zip`.

### 4. The Worker Path

**4.1 — Extract the ZIP and check the file layout**

Extract `tcb-telegram-worker.zip` (on Windows: right-click → Extract All). Inside the extracted folder you should see this layout:

```
index.js
tcb-worker.js
session-do.js
tcp-adapter.js
telegram-router.js
wrangler.toml
README-TELEGRAM.txt
core/
├── bridge.js
├── bridge-page.js
├── capability.js
├── dc-config.js
├── do-routing.js
├── limits.js
├── obfuscated2.js
├── protocol-v3.js
├── session.js
├── telegram-config.js
└── token.js
```

Do not upload the ZIP file itself to GitHub. The files inside it, with this same layout, must be at the **root** of the repository: `wrangler.toml` must be visible directly on the repository's main page, not inside another folder.

**4.2 — Upload to GitHub**

1. Open your private repository's page.

2. Click **Add file** → **Upload files** (in an empty repository the "uploading an existing file" link does the same).

3. Open the extracted folder, select everything inside it (Ctrl+A), and drag and drop it directly into the GitHub upload area; **the `core` folder must be included**. (GitHub lets you drag and drop files or folders; up to 100 files at a time, each up to 25 MiB. This package has 18 files.) Note: if you drag the extracted folder itself, the files go inside one extra folder and Cloudflare will not find `wrangler.toml` at the root.

4. Wait until all files appear in the upload list.

5. In **Commit message**, type a short text (for example `Add TCB Telegram package`).

6. Choose **Commit directly to the main branch** and click **Commit changes**. (If you choose to create a new branch and click **Propose changes**, the files go to another branch and Cloudflare, which follows `main`, will not deploy them.)

**4.3 — Verify the layout**

On the repository's main page you should see the `core` folder and the files `index.js`, `tcb-worker.js`, `session-do.js`, `tcp-adapter.js`, `telegram-router.js`, `wrangler.toml` and `README-TELEGRAM.txt`. Click `core`; it should hold 11 files. If something is missing, click **Add file** → **Upload files** again and add only that.

**4.4 — Connect the repository to Cloudflare**

*Recommended: connect to the existing Worker (the one you created in step 3)*

1. In the Cloudflare dashboard open the **Workers & Pages** page and click that Worker.

2. **Settings** → **Builds** → **Connect**.

3. If this is your first time, choose GitHub and grant access. On the GitHub page it is better to choose **Only select repositories** and pick only this repository.

4. Select your private repository.

5. Check the build settings:
- **Git branch:** `main` (default)
- **Build command:** leave empty (the package needs no build step)
- **Deploy command:** `npx wrangler deploy` (Cloudflare's default; keep it)
- **Root directory:** empty (because `wrangler.toml` is at the repository root)

6. Save the connection. According to Cloudflare's documentation, after connecting an existing Worker the first build starts when you **push a new commit** to that branch. The simplest way: in GitHub open `README-TELEGRAM.txt` → the pencil (Edit) icon → add an empty line → **Commit changes** (on `main`).

*Second way: a new Worker from the repository (only if you have not created a Worker with the same name)*

If you know your final address and have not created a Worker yet: **Workers & Pages** → **Create application** → next to **Import a repository** click **Get started** → choose your GitHub account in **Git account** → choose the repository → set the project name exactly equal to `name` in `wrangler.toml` → **Save and Deploy**.

**4.5 — Check the build and deployment**

Worker page → **Deployments** tab → at the bottom, **View build history**. The build should finish successfully and the new version should show as active under **Deployments**. The Worker address is also shown under **Settings** → **Domains & Routes** in the `workers.dev` section. If the build fails, see "Troubleshooting" below.

Important: Cloudflare Workers Builds compares the Worker name in the dashboard with `name` in `wrangler.toml`, and the build fails if they differ. From now on every commit to `main` is built and deployed automatically, so know which repository and branch control the Worker you are using. If you already have a working Worker whose code you created in Edit code, connecting a repository replaces its code with the package code; enter the same Token and Password as before, and do not delete the old Worker just to connect it.

**4.6 — Set TELEGRAM_SECRET**

After the first successful deployment: Worker → **Settings** → **Variables and Secrets** → **Add** → set **Type** to **Secret** → **Variable name:** `TELEGRAM_SECRET` → **Value:** exactly the value in the panel's Secret box (with the `dd` prefix if Random padding is on) → **Deploy**.

Do not put this value under "Build variables and secrets"; that area is only available during the build and the running Worker does not see it. `TELEGRAM_SECRET` must be in **Variables and Secrets** (Runtime). Click **Deploy** after any change there.

**4.7 — Add the proxy in Telegram**

Open the panel's link (the **Link** field) and confirm, or enter the Hostname and Secret manually in Telegram's proxy settings. Then check the proxy's connection status in Telegram and send a test message.

### 5. The Pages Path

This path has two separate parts: the Pages project (direct upload) and a companion Worker (from GitHub). Both must be active.

1. In the panel, select the **Pages** tab and complete Section 3. Two files are downloaded: `tcb-pages-worker.zip` and `tcb-telegram-worker.zip`.

2. **The Pages project:** following "Step 1" above (**Create application** → **Get started** → **Drag and drop your files**), create the project with your chosen name, drop `tcb-pages-worker.zip` (without extracting it) and click **Deploy site**. Compare the resulting address with the address you entered in the panel.

3. **The companion Worker:** extract `tcb-telegram-worker.zip` and, like Section 4 (4.1 to 4.3), upload it to a **new, separate** private repository. Its layout is like the Worker package but without `tcb-worker.js`. Then **Create application** → next to **Import a repository** click **Get started** → choose the repository → set the project name exactly equal to `name` in `wrangler.toml` (that is `project-name-telegram`) → **Save and Deploy**.

4. On the companion Worker, set `TELEGRAM_SECRET` as a Secret under **Variables and Secrets**, as in 4.6.

5. **Bind Pages to the companion Worker:** Pages project → **Settings** → **Bindings** → **Add** → **Service binding**. In **Variable name** enter `TELEGRAM_WORKER` and in **Service** choose the companion Worker (`project-name-telegram`). If the dashboard asks for the environment, choose **Production**.

6. The binding only takes effect after a new deployment: Pages project → **Create a new deployment** and drop `tcb-pages-worker.zip` again.

7. You do not need to set `TELEGRAM_SECRET` in Pages; the Secret lives only on the companion Worker. The Telegram Hostname is the Pages address (`name.pages.dev`); do not enter the companion Worker's `workers.dev` address in Telegram.

### Cloudflare Variables: Build vs Runtime

**Build** variables are available only while Cloudflare builds the project. **Runtime** variables are available while the Worker runs, and the Worker sees only these. They are not the same thing.

| Name | Type | Where | Required? |
|---|---|---|---|
| `TELEGRAM_SECRET` | Secret | Worker → Settings → Variables and Secrets (Runtime) | Yes; without it the Telegram feature stays off but VLESS/Trojan keep working unchanged |
| `TELEGRAM_HOSTNAME` | Plain variable | Already written in the package's `wrangler.toml`; do not create it by hand | Yes; must equal the panel's Hostname |
| `TELEGRAM_DIAG` | Plain variable | Worker → Settings → Variables and Secrets (Runtime) | No; set it to `1` only while troubleshooting and remove it afterwards. It logs a few sanitized connection-stage events, not traffic content |

Plain variables you created only in the dashboard (such as `TELEGRAM_DIAG`) may be replaced by the `wrangler.toml` settings on the next deployment from GitHub; check that they still exist after each deployment. It is also a good idea to confirm `TELEGRAM_SECRET` is still listed under **Variables and Secrets** after each deployment.

Never put the Secret on GitHub, in a README or in public files. If you change the Secret or Random padding, update `TELEGRAM_SECRET` in Cloudflare and the secret in Telegram too.

### Custom Domain

If you connected a custom domain to the Worker or Pages (see [Connect a Custom Domain to the Worker](#connect-a-custom-domain-to-the-worker)), turn on the custom domain checkbox in the panel. The Telegram Hostname becomes that custom domain and you must enter it in Telegram. The Worker name is still built from the `workers.dev` or `pages.dev` address.

### Updating and Changing Settings

- **Changing the Token, Password, Fallback Domain or Hostname:** download a new ZIP and upload the files of the same names again through **Add file** → **Upload files** (a file with the same name is replaced), committing to `main`. Cloudflare builds and deploys automatically. On the Pages path use **Create a new deployment** for `tcb-pages-worker.zip`.
- **Changing the Secret or Random padding:** only change `TELEGRAM_SECRET` in Cloudflare (and **Deploy**) and enter the new Secret in Telegram.
- **Changed the Telegram address?** Rebuild the package in the panel with the new address and upload the fresh ZIP.

### Troubleshooting

| Problem | Cause and fix |
|---|---|
| The build fails with a name error | The Worker name in Cloudflare differs from `name` in `wrangler.toml`. Make them the same (the Worker name was built from the first part of the panel address). |
| The build cannot find `wrangler.toml` | The files went into an extra folder. Compare the repository layout with 4.3; or set **Root directory** under **Settings** → **Builds** to that folder. |
| Telegram does not connect | `TELEGRAM_SECRET` is not set, differs from Telegram's secret (or the `dd` prefix is wrong), Deploy was not run after setting the Secret, or the Hostname in Telegram differs from the panel's Hostname. |
| Pages does not work but the companion Worker is fine | The Service binding is missing or no new deployment was made after it (steps 5 and 6 of Section 5). |
| Nothing is deployed after a commit | The commit was not on `main` or went to another branch. |

### Official Links

- [Cloudflare Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/)
- [Workers Builds — Configuration](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/)
- [Git integration for Workers](https://developers.cloudflare.com/workers/ci-cd/builds/git-integration/)
- [GitHub integration for Workers](https://developers.cloudflare.com/workers/ci-cd/builds/git-integration/github-integration/)
- [Environment variables in Workers](https://developers.cloudflare.com/workers/configuration/environment-variables/)
- [Secrets in Workers](https://developers.cloudflare.com/workers/configuration/secrets/)
- [Pages Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/)
- [Pages Bindings](https://developers.cloudflare.com/pages/functions/bindings/)
- [GitHub: Creating a new repository](https://docs.github.com/en/repositories/creating-and-managing-repositories/creating-a-new-repository)
- [GitHub: Adding a file to a repository](https://docs.github.com/en/repositories/working-with-files/managing-files/adding-a-file-to-a-repository)

## Settings Guide

### Protocols — VLESS and Trojan

This tool supports both the VLESS and Trojan protocols on a single Worker or Pages project. The Token (UUID) is used for VLESS authentication and the Password for Trojan authentication; the two operate completely independently, and changing either one in the Worker/Pages code only disables that specific protocol (exactly like how the Token behaved in earlier versions). The "Output Protocols" checkboxes in Step 3 determine which protocol(s) get configs (link, JSON, Sing-box, and Clash) built for you; the Worker/Pages code always supports both protocols, and toggling these checkboxes doesn't require redeploying the Worker/Pages project.

### TLS Fingerprint

This setting determines which browser or device your client presents itself as during the TLS handshake. DPI systems can detect proxy traffic by examining the TLS pattern; choosing a common Fingerprint like chrome or firefox makes this detection harder. Available options:

`chrome` — `firefox` — `safari` — `ios` — `android` — `edge` — `360` — `qq` — `random` — `randomized`

### Transport — WebSocket or XHTTP

WebSocket is the default. XHTTP (`stream-one` mode) is optional and only used when you select it yourself.

**Requirements for XHTTP (all of them are needed)**
1. Your own domain is attached to the Worker and proxied in Cloudflare (orange cloud).
2. In Cloudflare, the **Network** settings of that domain have the **gRPC** option turned on.
3. In the TCB panel, enable and fill in the "custom domain".
4. Get the Worker code from the panel again and replace the old one.

No variable, KV or other setting is needed in Cloudflare.

- XHTTP does not work on `workers.dev`: Cloudflare rejects gRPC requests there with a 403, and without the gRPC header it buffers the upload body.
- Only VLESS and only TLS port 443 are built, and the outputs contain only the custom domain.
- XHTTP appears in the links, the Xray JSON and the Clash/Mihomo YAML. The Sing-box core does not support XHTTP, so no Sing-box output is built for it.
- The Xray core shows a deprecation notice for the WebSocket transport and for the Trojan protocol; the notice is not an error and both still work.
- For troubleshooting you can open the panel with `?debug=1` at the end of its address; the Worker code you get from it then writes one summary line per XHTTP request to the Cloudflare log (without the token, domain or IP).
- Cloudflare limit: the maximum size of a request body that reaches a Worker depends on the plan of the domain (Free and Pro: 100 MB, Business: 200 MB). In XHTTP mode the data you send (upload) is the body of that request, so a very large upload on a single connection may be cut. This limit does not apply to the response (download); Cloudflare sets no size limit on response bodies.

### WebSocket Path

The WebSocket path used in the configs (in XHTTP mode the same path is used for XHTTP). Available options: `/vless`, `/proxy`, `/v2ray`, `/ws`, `/`

### Non-TLS Ports and the Cloudflare Pages Limitation

Non-TLS configs (plain WebSocket ports) only work if you've deployed the code to a **Cloudflare Worker**. If you've deployed to **Cloudflare Pages**, these configs will never work, under any circumstances.

This is a permanent, official limitation on Cloudflare's side — not a TCB bug, and not something fixable by changing the Worker/Pages code: Cloudflare Pages always and automatically redirects every HTTP (non-TLS) request to HTTPS — this redirect happens at Cloudflare's own network layer, before the request ever reaches your code. Per Cloudflare's own team, this behavior is intentional and isn't going to change. For this reason, TCB automatically disables the non-TLS ports section whenever you select the **Pages** tab in the panel.

Based on documentation from similar projects, the same limitation also applies to a **Worker with a Custom Domain attached** — meaning even on a Worker (not Pages), if you've connected a custom domain to it, configs built for that specific custom domain can never use non-TLS ports. For this reason, when you use TCB's custom domain feature (full details in the [Connect a Custom Domain to the Worker](#connect-a-custom-domain-to-the-worker) section below), the configs built with that domain are always and automatically generated as TLS-only — without restricting the non-TLS ports for your main `workers.dev` address, since that address still fully supports non-TLS ports.

If you only need a non-TLS config (for example, for networks where TLS itself is blocked) and don't intend to use a custom domain, the **Worker** deployment method with the default `*.workers.dev` address is entirely sufficient on its own.

### Connect a Custom Domain to the Worker

If you have a personal domain (for example, an `.ir` domain or any other TLD) and want to use it **in addition to** the default `workers.dev` address to reach your Worker, that's entirely possible — and it's a free, official Cloudflare feature, not something that requires extra setup in TCB. The Worker code TCB generates for you works with a custom domain with no changes at all.

**Why doesn't TCB have a one-click "auto-connect domain" button like some similar panels?**
Some similar panels (which run as a persistent application on Cloudflare with a KV database) have a Custom Domain field in their settings that connects your domain for you with a single click. That capability is only possible because those panels first collect a **Cloudflare API Token** with access to your account and make the change directly through the Cloudflare API on your behalf. TCB is deliberately, from the ground up, a fully static and offline tool that never collects any token, API secret, or Cloudflare account information from you, and never makes any network call to any server other than the one you're deploying to yourself; collecting such a token from you would directly violate the exact principle of offline simplicity and security TCB is known for. Fortunately, connecting a custom domain doesn't require any token or API at all — it's done entirely through Cloudflare's own official dashboard, in a few simple clicks.

**Steps to connect a domain (current Cloudflare dashboard method):**

1. Add your domain to Cloudflare: sign in to your Cloudflare account, choose the option to add a domain from the homepage, and enter your domain (e.g. `example.ir`) without `https://` and without `www`.

2. Cloudflare will show you two Nameservers. Go to the panel of the company you bought the domain from (the registrar) and, in the domain's settings, replace the current Nameservers with these two.

3. Wait for the domain's status in Cloudflare to become `Active` (usually takes anywhere from a few minutes to a few hours).

4. Go to `Workers & Pages` and click on your Worker.

5. From `Settings` ← `Domains & Routes` ← `Add` ← `Custom Domain`, enter and add a subdomain of your choice (e.g. `vpn.example.ir` — not the bare `example.ir`).

Cloudflare automatically creates the necessary DNS record and a valid TLS certificate for you — no manual DNS record setup or separate certificate issuance is needed.

6. In the TCB panel, in Step 2, right below the main Worker/Pages address box, there's a checkbox labeled "I've also connected a custom domain to the Worker." Enabling it reveals a new text field; enter that same subdomain (e.g. `vpn.example.ir`) there.

**Important note:** These two addresses aren't alternatives to each other — they're combined. The top box (your main Worker/Pages address) stays untouched and builds configs exactly as before; the second box only adds extra configs using your custom domain. The JSON and YAML configs (Xray, Sing-box, Clash) build both sets into one combined file, marked with the 🌐 emoji; the single link-format configs are built separately for both addresses, side by side, with a `CD` (short for Custom Domain) tag in the name of the custom-domain versions. Since a custom domain doesn't support non-TLS ports, its configs are always built as TLS-only — so at least one TLS port must be selected in the "Ports & Fingerprint" section, or the panel will warn you when generating configs.

### Fallback Domain

In Step 2, below the Worker/Pages address box, there's an optional field labeled "Fallback Domain." If someone opens your Worker/Pages address directly, without a proxy app, they see a blank response by default — which can be a signal that this address is something special. By filling in this box with the address of a real, harmless website (e.g. a news site), that visitor sees the content of that site instead of the blank response.

**⚠️ Important note:** Unlike most other settings, which only apply on the client side, this value is embedded directly inside the Worker/Pages code. This means every time you change or clear this box, you need to fetch the Worker/Pages code again from the panel (copy or download) and replace it on Cloudflare, or the change won't take effect.

### Fragment

Enabling Fragment splits the TLS handshake data into smaller pieces, making it harder for DPI to detect. This setting fully and precisely applies to the JSON config dedicated to the Xray core; it also applies to the Sing-box JSON config, but only as a simple on/off flag (without precise control over piece length or timing, since Sing-box doesn't offer that level of control). The Clash/Mihomo format and the single-link URL configs (`vless://`, `trojan://`) don't support Fragment at all, and this setting has no effect on them. Fragment and ECH cannot be enabled at the same time.

Fragment settings:
- **packets**: the type of data that gets fragmented. The value `tlshello` is recommended for fragmenting the TLS Client Hello.
- **lengths**: the size of each fragment (bytes).
- **delays**: the time interval between sending fragments (milliseconds).
- **maxSplit**: the maximum number of times a packet is split.

In the lengths and delays fields, instead of a simple range (e.g. `10-20`), you can enter several comma-separated sequential values (e.g. `3-5,6-8,10-20`) so each cut has a different size or delay; the last value entered keeps repeating for any further cuts.

#### Advanced Finalmask Settings (optional — Xray core JSON only)

This section is a sub-part of the Fragment settings, designed for users facing severe upload restrictions on mobile or fixed networks. These settings only apply to the Xray core JSON config and have no effect on the Sing-box or Clash configs.

- **Enable a second Fragment stage (two-layer)**: when enabled, the output of the first Fragment stage is split once more (equivalent to adding a second fragment object to the `finalmask.tcp` array). The Stage 2 packets, Stage 2 lengths, Stage 2 delays, and Stage 2 maxSplit fields work exactly like the first stage's fields and support the same comma-separated sequential-values syntax.
- **Use the unsafe fingerprint instead of the selected one**: when enabled, instead of mimicking a specific browser's fingerprint (e.g. Chrome or Firefox), the Xray core builds a raw ClientHello packet with a fixed, predictable length. This option only affects the Xray core JSON output; the link format, Sing-box, and Clash still use the same fingerprint you selected in the "Ports & Fingerprint" section.
- **Custom Cipher Suites**: optionally enter a custom list of cipher suites. This value is also only added to the Xray core JSON, and if the field is left empty, no extra field is added to the output at all.

The point of combining these three options is to keep the real length of the ClientHello packet fixed and predictable, so the Fragment split points (in both the first and second stage) always land accurately — which is what improves upload speed on severely-restricted networks.

### ECH — Encrypted Client Hello

ECH is an additional encryption layer over the TLS handshake that hides the destination domain name (SNI) from DPI systems. When you enable ECH, your Worker or Pages domain's encryption key is fetched automatically from the DNS server, and the Client Hello is encrypted before being sent.

Simply enabling the checkbox is enough. The default address in the DNS box (Cloudflare DoH) is suitable for most users. If you have your own DoH Proxy, replace it with that address for greater reliability. ECH applies to all four output formats (VLESS/Trojan link, Xray JSON, Sing-box JSON, and Clash JSON), only in Normal mode (without Fragment), since Fragment and ECH cannot be enabled at the same time.

### Advanced JSON Settings

- **Fake DNS**: fake DNS to improve resolve speed on the client.
- **IPv6**: enable or disable IPv6 support.
- **Allow LAN**: lets other devices on the local network use the proxy.
- **TCP Fast Open**: improves connection speed by reducing handshake latency.
- **Log Level**: choose one of five levels — `debug`, `info`, `warning`, `error` or `none` — for the log of the JSON configs of all three cores (Xray, Sing-box and Clash/Mihomo). The default is `warning`, and `none` turns logging off completely. The chosen value is converted to match each core's own structure: in Sing-box `warning` becomes `warn` and `none` becomes `disabled: true`; in Clash/Mihomo `none` becomes `silent`; in Xray the chosen value is placed in `loglevel`, the Access Log is always disabled, and with `none` the Error Log is disabled too. No log file path is ever written into the config.
- **Local DNS**: the DNS server used to resolve domestic domains of the selected countries (default: 8.8.8.8).
- **Remote DNS / DoH**: the DNS server for traffic outside the selected countries (default: Cloudflare DoH). You can use the [DoH Proxy](https://github.com/4n0nymou3/cloudflare-doh-proxy) tool to build your own dedicated DoH server on Cloudflare.

### Routing Rules

**Rules source for Sing-box and Clash**: you can enter your own <bdi>Iran-v2ray-rules</bdi> repository as `https://github.com/<user>/Iran-v2ray-rules`. Rule files are downloaded from the same user’s `Iran-sing-box-rules` and `Iran-clash-rules` repositories, so both must exist and keep the same file names and branches (`rule-set` and `release`). If the box is empty or the address is invalid, the default repository is used. The panel does not check that the repository exists. Xray and URL configs use your client’s own Geo Assets.

This section contains two groups of checkboxes that are applied consistently across all three output formats (Xray, Sing-box, Clash):

- **Bypass rules — Iran, China, Russia**: determines which country/countries' traffic and DNS are routed directly, without going through the proxy. At least one country must be enabled; by default only Iran is selected. For greater accuracy and to prevent DNS poisoning, detecting each country's domestic domains in the Xray config is accompanied by an extra DNS verification layer (expectIPs).
- **Block rules — Ads, Porn, QUIC, Malware, Phishing, Cryptominers**: determines which categories are blocked. QUIC means blocking UDP traffic (including HTTP/3) so the browser automatically switches to regular HTTPS that passes through the tunnel. By default, only QUIC is enabled; the other categories (Ads, Porn, Malware, Phishing, Cryptominers) need to be enabled manually if you need them.

Enabling any of the Malware, Phishing, or Cryptominers checkboxes shows a warning message. Unlike Ads and Porn, these three categories don't exist at all in the default ("Official") geo dataset that many clients (like v2rayNG) ship with — they're only defined in supplementary datasets such as Chocolate4U or Loyalsoldier. If your client's Geo Assets aren't set to and downloaded from one of these supplementary datasets, enabling these three checkboxes can prevent the config from connecting at all (especially in the Xray core JSON config, since unlike Sing-box and Clash, that core has no way to auto-fetch these files from a URL specified within the config itself). To fix this, in your client's settings (e.g. in v2rayNG, under Settings → Geo Assets Provider) select Chocolate4U/Iran-v2ray-rules or Loyalsoldier and download/update the files.

For each country and each category, the GeoIP/GeoSite databases specific to that output format are used.

### Bypass Sanctions

Independent of the Bypass rules above (the "Routing Rules" section further up), this section lets you route services that block Iranian IPs because of sanctions (not local filtering) directly, using a dedicated DNS: OpenAI, Google AIs, Anthropic, xAI, Microsoft, Oracle, Docker, Adobe, Epic Games, Intel, AMD, Nvidia, Asus, HP, and Lenovo. The anti-sanction DNS box above these checkboxes defaults to 178.22.122.100 (Shecan) and can be changed to any DNS you prefer. This feature is entirely client-side and has no effect on the Worker/Pages code.

Right below these checkboxes, a separate text box called "Custom Anti-Sanction Domains" is also available — for specific sanctioned domains or services not covered by the 15 categories above. Domains entered here are, unlike the "Custom Bypass Rules" box further down, both routed directly and resolved using the same anti-sanction DNS above. Note: this box only accepts domains (not IPs or CIDRs), since DNS only resolves domains and has no meaning for a raw IP — use the boxes below for IP/CIDR.

### Custom Routing Rules

Two independent text boxes ("Custom Bypass Rules" and "Custom Block Rules") let you enter your own domain, IP, or CIDR — one per line — that aren't covered by the built-in checkboxes above. An entered domain also covers all of its subdomains. Note: these two boxes only decide the connection path (direct vs. tunneled) and do not apply the anti-sanction DNS to them — for that, use the "Custom Anti-Sanction Domains" box in the Bypass Sanctions section above. These boxes are entirely client-side, with no effect on the Worker/Pages code.

### Observatory Settings

This section controls how the Xray core tests and selects the best server, and mirrors the Observatory Settings screen of the v2rayNG client exactly:

- **leastPing Interval**: the interval between simple ping tests used to pick the fastest server. Default is `3m` (3 minutes).
- **leastLoad Interval**: the interval between rounds of the more advanced leastLoad test. Default is `5m` (5 minutes).
- **leastLoad Mode**: the HTTP method used for the test request — `HEAD` or `GET`. Default is `HEAD`.
- **leastLoad Sampling**: the number of samples taken per leastLoad test round. Default is `2`.
- **leastLoad Timeout**: the maximum time to wait for each test request. Default is `30s` (30 seconds).

Time values (leastPing Interval, leastLoad Interval, leastLoad Timeout) must be entered with an `m` (minutes) or `s` (seconds) suffix — e.g. `3m` or `30s` — and leastLoad Sampling must be a positive integer; the panel automatically prevents invalid values from being entered in these fields. These settings apply only to the Xray-core JSON config (as `observatory` and `burstObservatory` blocks) and have no effect on the Sing-box or Clash configs.

> Technical note: since the Xray core has fully removed the `allowInsecure` TLS option, it has been removed from every Xray-core JSON config generated by TCB (including Chain Proxy configs) to stay fully compatible with the latest Xray core releases and clients built on it (such as v2rayNG).

### Chain Proxy — Fixing the Outbound IP

By entering a URL-format config from an external server (e.g. a VPS with a fixed IP) into the Chain Proxy box, TCB configs get chained to that server: you connect first through your Worker or Pages project (to bypass filtering) and then through that server to the internet — meaning the outbound IP is always fixed and equal to that server's IP.

Formats supported in this box: VLESS (tcp/ws/grpc networks with none/tls/reality security), Trojan (tcp/ws/grpc with tls), Shadowsocks, SOCKS5, and HTTP.

Important notes:
- This feature only applies to JSON configs for Xray, Sing-box, and Clash, not single link-format configs, since chaining requires two coordinated nodes that can only be defined in a complete config file.
- When this feature is enabled, a ⛓️ emoji is added next to the JSON config names so it's clear which configs are chained.
- The config you enter in this box must not belong to another Cloudflare Worker or Pages project, since neither has a dedicated fixed IP; be sure to use a config from a real server (like a VPS) with its own dedicated IP.
- SOCKS5 and HTTP configs must include a username and password (e.g. `socks://user:pass@host:port`); the Xray core requires both for these two protocols, and the Chain config won't work without them. TCB checks for this at config-generation time and shows a clear error if they're missing.
- To disable this feature, leave the Chain Proxy box empty.

### Config Output Formats

After building the config, the result is available simultaneously in four formats:

- **VLESS link** (`vless://`) — for direct import into v2rayNG and similar clients.
- **JSON for Xray** — a complete config with least-ping mode for automatically selecting the fastest server.
- **JSON for Sing-box** — a complete config for Sing-box, Hiddify, and NekoBox, including ECH support when enabled.
- **JSON for Clash / Mihomo** — a complete config for Clash Meta and similar clients like Clash Verge, including ECH support when enabled. This file is written with a JSON structure but downloaded with a `.yaml` extension, since JSON is a valid subset of YAML. Note that the Clash/Mihomo format doesn't support Fragment.

All four formats are built from the same settings (IPs, ports, Fingerprint, Fragment, advanced JSON settings).

### Config Naming

The name of all three JSON/YAML formats (Xray, Sing-box, Clash) is determined automatically and consistently, in the form `👽 TCB WS Normal W 🚀`: the first part is the transport (`WS` for WebSocket, or `XHTTP`), the second is the config's mode (`Normal` for the regular mode, `Fragment` if Fragment is enabled, or `ECH` if ECH is enabled), and the third is the deployment type (`W` for Worker, or `P` for Pages). In the optional "Config Name" field (at the end of Step 3's settings, after Chain Proxy), you can also enter a custom name; this name is applied to the config itself (across all three formats) as well as to the downloaded JSON/YAML file names. If Chain Proxy is enabled, the ⛓️ emoji is also appended to this name.

The names of single link-format configs (and of the nodes inside the Sing-box and Clash configs) are also built automatically, for example `TCB-VLESS-WS-TLS443-ECH-W-IPv4_1-chrome`. Its parts are, in order: the protocol (`VLESS` or `TROJAN`), the transport (`WS` or `XHTTP`), the security and port (`TLS443` or `NoTLS80`), `ECH` (only on TLS configs when ECH is enabled), the deployment type (`W` for Worker, `P` for Pages), `CD` (only on configs built with a custom domain), the address type and number (`IPv4_1`, `IPv6_1`, or `Domain_1`), and finally the Fingerprint (only on TLS configs).

The downloaded file names follow the same pattern: `TCB_WS_Normal_W.json` for Xray, `TCB_Singbox_WS_Normal_W.json` for Sing-box, `TCB_Clash_WS_Normal_W.yaml` for Clash, and `TCB_URL_WS_Normal_W.txt` for the single link-format configs. Since Fragment does not apply to link configs, the mode in the link file's name is only `Normal` or `ECH`.

### Clear All & Security

The "🔄 Clear All & Start Over" button sits below the Generate Config button and, after a confirmation prompt, restores the panel to exactly the same state it's in on the very first page load: every field returns to its default value, a fresh Token and Password are generated, and the generated configs section disappears.

This button isn't just a visual reset. It also fully wipes the actual content of the generated configs (which otherwise stays behind in the page) from the page's memory, clears the system clipboard (where supported by the browser), and the sensitive fields (Token, Password, Worker/Pages address, IPs, Chain Proxy, config name) have browser Autofill disabled. On top of that, even if you forget to click this button, the same full wipe happens automatically and silently the moment you close or leave the page.

These protections are specifically designed for using this tool on public or shared computers (internet cafes, workplaces, and the like) so the next person can't extract your information from the page's background state, the clipboard, or the browser's Autofill memory. That said, for complete security, it's still recommended to clear your browser history and site data after using such systems.

## Running Offline on Your Own Device

If you want to run this tool without an internet connection, directly on your own device, follow the steps below.

### Required Tools

To run this project locally, you need two things:

- **Git** — to download the project files from GitHub
- **Python** — to run a simple local server

---

### Step 1 — Install Git (if needed)

If Git isn't installed on your system, install it first:

**Linux (Ubuntu/Debian):**

</div>

```sh
sudo apt install git
```

<div align="left" dir="ltr">

**macOS:**

</div>

```sh
brew install git
```

<div align="left" dir="ltr">

**Windows:** download and run the installer from [git-scm.com](https://git-scm.com).

**Termux on Android:**

</div>

```sh
pkg install git
```

<div align="left" dir="ltr">

**iSH on iOS:**

</div>

```sh
apk add git
```

---

<div align="left" dir="ltr">

### Step 2 — Clone the Project

The command below downloads all the project files from GitHub to your device:

</div>

```sh
git clone https://github.com/4n0nymou3/tcb.git
```

<div align="left" dir="ltr">

> **Note:** the `git clone` command means "make me a complete copy of this project." After running it, a folder named `tcb` will be created in your current path.

---

### Step 3 — Enter the Project Folder

</div>

```sh
cd tcb
```

<div align="left" dir="ltr">

> **Note:** the `cd` command means "go into this folder." You must do this step, otherwise the next steps won't work.

---

### Step 4 — Install Python (if needed)

Python is usually already installed on Linux and macOS. If it isn't:

**Linux (Ubuntu/Debian):**

</div>

```sh
sudo apt install python3
```

<div align="left" dir="ltr">

**macOS:**

</div>

```sh
brew install python3
```

<div align="left" dir="ltr">

**Windows:** download the installer from [python.org](https://python.org). Be sure to check **Add Python to PATH** during installation.

**Termux on Android:**

</div>

```sh
pkg install python
```

<div align="left" dir="ltr">

**iSH on iOS:**

</div>

```sh
apk add python3
```

---

<div align="left" dir="ltr">

### Step 5 — Start a Local Server

This tool is a web page and needs a server to run correctly. Python will build this simple server for you.

Depending on the Python version installed on your system, run one of the commands below:

**Python 3 (Linux, macOS, Windows, Termux):**

</div>

```sh
python -m http.server 8080
```

<div align="left" dir="ltr">

**Python 3 on iSH:**

</div>

```sh
python3 -m http.server 8080
```

<div align="left" dir="ltr">

**Python 2 (older version):**

</div>

```sh
python -m SimpleHTTPServer 8080
```

<div align="left" dir="ltr">

> **Note:** `8080` is the port number. If that port is already in use, you can substitute another number like `8000` or `9090`.

When the server starts successfully, you'll see something like this:

</div>

```
Serving HTTP on 0.0.0.0 port 8080 ...
```

---

<div align="left" dir="ltr">

### Step 6 — Open the Tool in Your Browser

Open your browser and enter the address below:

</div>

```
http://localhost:8080
```

<div align="left" dir="ltr">

---

### Stopping the Server

When you're done, simply press the following keys in the same terminal window to shut down the server:

</div>

```
Ctrl + C
```

<div align="left" dir="ltr">

#### If You Accidentally Closed the Terminal

Sometimes you close the terminal window, but the server keeps running in the background and holds onto port 8080. In that case, the next time you try to start the server you'll get an error.

To fix this, run the two commands below in order:

**First — find the program occupying port 8080:**

</div>

```sh
lsof -i :8080
```

<div align="left" dir="ltr">

This command shows a table. In the `PID` column you'll see a number — that number is the ID of the program that needs to be closed.

**Second — close that program using its ID:**

</div>

```sh
kill -9 PID
```

<div align="left" dir="ltr">

Replace `PID` with the actual number from the previous command's output. For example, if the number was `2341`:

</div>

```sh
kill -9 2341
```

---

<div align="left" dir="ltr">

## Related Tools

- [Clean IP Scanner](https://github.com/4n0nymou3/Clean-IP-Scanner) — find clean Cloudflare IPs with Termux on Android
- [DoH Proxy](https://github.com/4n0nymou3/cloudflare-doh-proxy) — build your own dedicated DNS over HTTPS server on Cloudflare

## License

This project is released under the [MIT License](LICENSE) — free to use. The fonts embedded in `css/fonts.css`, JetBrains Mono and Vazirmatn, remain under their own SIL OFL 1.1 license ([JetBrains Mono](https://github.com/JetBrains/JetBrainsMono), [Vazirmatn](https://github.com/rastikerdar/vazirmatn)).

---

## Author

Designed and developed by: **Anonymous**

Contact: [Telegram](https://t.me/An0nymou3Bot)

---

## Support the Project

If this tool was useful to you:

- ⭐ Give the repository a Star
- Share it with your friends

</div>