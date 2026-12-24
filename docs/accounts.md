English | [繁體中文](accounts.zh_tw.md) · [Back to the README](../README.md)

# Accounts, API and MCP

## First sign-in and creating the administrator

For a remote deployment, set a 32–512 character `ACCESS_SETUP_TOKEN` and enter the same token in the form. A direct connection from the same machine does not need the token; a request that passed through a reverse proxy does, even when the proxy runs on that machine. You can also run `keyword-vault bootstrap <username>` and supply the password on stdin to create the first administrator offline. Neither the token nor the password is ever printed.

On a blank installation, the home page, the sign-in page and every page that requires sign-in redirect to `/first-login`. Enter a username of 3–64 letters, digits or `. _ -`, an optional display name of up to 100 characters, and a password of 8–200 characters with its confirmation, then press 建立管理員 (Create administrator) to enter the workspace as the new administrator. If the two passwords differ, no request is sent.

This page exists only to create the first administrator. An installation that already has an account shows `/login` instead; other members are added by an administrator or apply on their own, depending on the registration setting. If another administrator finishes setup first, a stale page turns into the sign-in page. A legitimate same-site OAuth authorization flow resumes once the account has been created.

In Docker, keep `KV_PUBLIC_URL` and `ACCESS_PUBLIC_URL` on the same origin. The procedure and real-browser checks are in the [first sign-in verification log](first-login-verification.md).

![First sign-in page](images/first-login-1440-light.png)

## Member registration and approval

`/first-login` only creates the first administrator. Later members go from 註冊帳號 (Register) on the sign-in page to `/register`; registration is closed by default on a new installation. Under 設定 → 註冊與審核 (Settings → Registration & approval), an administrator chooses between closed, approval required, and open registration. Closing registration only stops new applications; those already submitted can still be processed.

Password registration includes a confirmation field. The username is 3–64 letters, digits or `. _ -`, the password is 8–200 characters (the same rule as every other account), and the display name is optional, up to 100 characters. Once Google or GitHub is configured, the registration page shows only the providers that are available. Registering through a provider creates an ordinary member and never merges with an existing account by e-mail address; the existing provider sign-in still only signs in accounts that are already linked.

Pending and rejected accounts cannot enter the workspace or use the API or MCP. Administrators filter applications by status, approve them, or reject them with a reason. The log underneath keeps the time and actor for each application, review and change to the registration setting. Disabling or enabling an existing account does not replace registration approval.

The [registration and approval verification log](registration-verification.md) covers the test scope and real-browser screenshots.

Real Chrome captures: [registration page, desktop, light](images/registration-register-desktop-light.png) · [administrator review, phone, dark](images/registration-review-mobile-dark.png). All eight captures (desktop/phone, light/dark) are in the verification log. After building, run `python docs/verify-registration.py --binary /path/to/binary` to reproduce the whole flow; it needs Python Playwright and Google Chrome.

## Account linking, API and MCP

Sign in with your existing username and password, then open **連線與存取** (Connections & access). The API and MCP use the same accounts, the same owner/public/group visibility and the same expression length limit. A private keyword does not become visible just because the caller is an administrator, and removing someone from a group or disabling an account takes effect on the next call.

The default URL is `http://127.0.0.1:8686`. Set `ACCESS_PUBLIC_URL` to the full origin the browser sees, including the port: it is used to build the issuer, resource and callback, and to decide what counts as same-origin. Use HTTPS in production, where cookies always get `Secure`. When developing with Vite, set `ACCESS_PUBLIC_URL=http://localhost:5173` on the back end; Vite forwards `/api`, `/oauth`, `/.well-known` and `/mcp` without rewriting the browser's Host.

GitHub uses `ACCESS_GITHUB_CLIENT_ID` / `ACCESS_GITHUB_CLIENT_SECRET` and Google uses `ACCESS_GOOGLE_CLIENT_ID` / `ACCESS_GOOGLE_CLIENT_SECRET`. Register these two callback URLs with the providers:

- `{origin}/oauth/callback/github`
- `{origin}/oauth/callback/google`

Provider sign-in only signs in accounts that are already linked: sign in with an existing account first, then link the provider under 連線與存取. It never creates an account and never merges by e-mail address. The sign-in page lists only configured providers; under 連線與存取 an unconfigured provider is shown disabled with an explanation. The last remaining sign-in method cannot be unlinked.

Sign-in allows 5 failures per client address and account, and 30 per client address, every 5 minutes. Behind reverse proxies, set `ACCESS_TRUSTED_PROXIES` so that visitors are told apart ([configuration](configuration.md#configuration)).

A personal key is created with a scope (`keywords:read` / `expressions:read`), an audience (`{origin}/api/v1` and/or `{origin}/mcp`) and an expiry. The secret is shown once; closing the panel removes it from the page, and it is never written to browser storage. Keys and OAuth grants are revoked on the same page. Only a cookie session can manage connections, applications and grants.

The available operations are `search_keywords`, `get_keyword`, `inspect_expression`, `compare_expressions`, `inspect_workbench` and `analyze_expression`. The compiler-compatible operations `compile_query`, `inspect_query` and `extract_terms` additionally require the `queries:read` scope. The API takes `POST /api/v1/{operation}` with JSON arguments and `Authorization: Bearer <key or access token>`; the fixed schema is at `/api/v1/openapi.json`, and caller-supplied destination URLs or identity headers are not accepted. MCP is served at `/mcp` over Streamable HTTP, protocol version **2026-07-28**, and works with the discovery and tool calls of a standard SDK. OAuth clients discover the server through metadata and use authorization code + PKCE S256 with an exactly matching resource/audience. The content of the consent screen is decided by the server and cannot be altered in the browser. Administrators register approved applications and callback URLs under 連線與存取; deleting one also removes every authorization given to it. Public dynamic client registration is off by default; set `ACCESS_DYNAMIC_CLIENT_REGISTRATION=true` only when you need it.

Usage shows actual daily counts (UTC) over 7, 30 or 90 days, with outcome, channel and pending attempts. One real domain operation counts once, whether it came through the API or MCP; discovery, management actions and rejected credentials do not inflate the numbers. Detailed audit records are kept for 90 days and contain no key secrets, no tokens, and no operation arguments or results.

<p align="center">
  <img src="images/access-02.png" alt="Usage and access log: date range, channel and outcome filters, daily counts and individual records" width="100%">
</p>

<p align="center">
  <img src="images/access-03.png" alt="Application consent screen: application name, the site it returns to, requested permissions, target resource and request deadline" width="640">
</p>

These screens were captured locally with synthetic data and a test-only loopback provider (including Google OIDC signature verification). They do not mean anything has been registered with a real provider. Tests, screenshot sources and the items still to check at deployment are in the [access verification log](access-verification.md).
