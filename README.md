# OTC-Den (manual desk)

Buy USDT (BEP-20) with BNB through a **manual, admin-verified workflow**. No wallet connection, no smart contracts.

```
User picks amount → enters their BSC address → sees exact BNB + our deposit address (QR) →
sends BNB from any wallet → pastes the tx hash → order lands in the admin's Telegram →
admin verifies on-chain → admin sends USDT to the user's address.
```

Stack: Vite + React + TypeScript, Tailwind v4, daisyUI v5, React Router, TanStack Query, Zod. Runtime deps are tiny (no wallet SDKs): `@noble/hashes` (EIP-55 address checksums), `qrcode`.

> **You are the settlement layer.** Every order is verified and paid out by a human. Read the admin runbook before going live, and get legal advice on KYC/AML and money-transmitter rules for your jurisdiction.

## Layout

```
web/
  src/            React app (pages: Buy, Pay, Orders, Terms)
  src/lib/        address (EIP-55), pricing (bigint), price sources, order schema/store, env
  server/         order intake handler (Request -> Response), platform-neutral
  api/orders.ts   Vercel adapter           functions/api/orders.ts   Cloudflare Pages adapter
  scripts/        gen-headers.mjs (CSP + security headers for both hosts)
  e2e/            Playwright flow tests (network mocked)
```

## How pricing works

- Rate = **median of Binance, Coinbase and CoinGecko** spot prices (all public, keyless; fetched in the browser). If sources differ by more than 1.5% quoting is **paused**. If only one answers, it is used.
- BNB owed = `USDT / (market × (1 − fee))`, **rounded up** to 6 decimals so a quote never under-collects. Integer (bigint) math only.
- The rate is **locked for `VITE_QUOTE_MINUTES`** (default 15) when the user taps "Lock rate". Pay page shows a countdown.
- The browser is untrusted. The intake endpoint re-checks the math and compares the user's price to its own Binance price, flagging deviations for you (see below).

## Setup

```bash
cd web
cp .env.example .env.local      # set VITE_DEPOSIT_ADDRESS at minimum
npm ci
npm run dev                     # /api/orders runs in dry-run mode: orders are logged to the terminal
npm test && npm run lint && npm run typecheck
npm run test:e2e                # Playwright (needs a browser: npx playwright install chromium)
```

### Telegram notifications (how orders reach you)

1. Message **@BotFather** → `/newbot` → copy the token.
2. Add the bot to a private chat/group, send a message, then open `https://api.telegram.org/bot<TOKEN>/getUpdates` to read the `chat.id`.
3. Set these as **server environment variables** in your host's dashboard (never `VITE_`): `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, `ALLOWED_ORIGIN=https://your-domain`, `DEPOSIT_ADDRESS=<same as VITE_DEPOSIT_ADDRESS>`.

### Deploy

- **Vercel:** import the repo, root directory `web`. `api/orders.ts` is picked up automatically.
- **Cloudflare Pages:** root `web`, build `npm run build`, output `dist`. `functions/api/orders.ts` is picked up automatically.

`npm run build` writes `vercel.json` and `public/_headers` with a strict CSP (enforced by default; `CSP_MODE=report-only` to trial changes), `frame-ancestors 'none'`, HSTS, etc. No third-party scripts; fonts are self-hosted. Outbound calls: the three price APIs and your own `/api/orders`.

## Admin runbook

Each Telegram message contains: ref, USDT amount, **expected BNB**, the locked rate and expiry, the user's receive address, the payment tx hash + BscScan link, contact, and automatic flags.

**For every order, check all of these before sending USDT:**

1. On BscScan the tx is **successful**, on **BNB Smart Chain**, a **native BNB** transfer **to your deposit address**.
2. Amount **≥ expected BNB** (underpayment: ask for a top-up, re-price, or refund minus fees).
3. Block time **≤ quote expiry** (if later, re-price at the current rate or refund).
4. Enough **confirmations** for the size (e.g. 15 blocks ≈ 45s for small orders, more for large).
5. The **tx hash has not been used for another order** (keep a simple log: ref, tx hash, status).
6. Flags: `⚠️ QUOTE DEVIATES…` means the user's price differs >1% from the server's, which may be tampering. Recompute the amount yourself from the current market price and treat the app's number as untrusted. `⛔ expired at submission` means re-price.
7. Then send **USDT (BEP-20)** to the address in the message (copy it from Telegram, compare the first/last 6 characters), and reply to the user with the delivery tx hash.

Keep USDT stock consistent with `VITE_AVAILABLE_USDT`; remove amounts you can't fill and redeploy (or change the env var).

## Security notes

- **Deposit address integrity is the #1 risk.** If someone alters the site or your env, users pay a thief. Protect the registrar/DNS/hosting accounts with hardware 2FA, use a multisig or hardware-wallet address, publish the address on your official channel, and keep it in the footer so users can cross-check. Consider a dedicated address (not your personal wallet).
- Secrets (`TELEGRAM_*`) live only in server env vars. The browser bundle contains only public config.
- The intake endpoint validates strictly (Zod), caps body size, checks `Origin`, has a honeypot field, and HTML-escapes user text before sending to Telegram. Add rate limiting/bot protection at your CDN (Cloudflare WAF / Turnstile) before launch.
- Receiving addresses are validated with EIP-55 checksums, and the burn address and your own deposit address are rejected.

## Known limits (by design, for now)

- **No database.** Order status is not tracked server-side; the Orders page is device-local (localStorage). Users contact support with their reference for status.
- **Manual verification.** No automatic payment detection. A later upgrade could add a DB, BscScan/RPC verification, unique deposit address per order, and status lookup.
- Users who pay but never submit a tx hash can only be matched by looking at the deposit address history; the pay page says to submit right after paying.
- The Terms page is a template for counsel to adapt.

## Tests

Unit/integration (Vitest, 55): EIP-55 vectors, bigint pricing (never under-collects), price aggregation (median, outlier refusal, failures), env validation, order schema, and the intake handler (tamper detection, size/origin/method checks, Telegram escaping, failure modes). E2E (Playwright, 4 flows × desktop+mobile): full buy flow, submission failure fallback, price-disagreement pause, static pages.
