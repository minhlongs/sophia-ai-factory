# Telegram Bot Setup — Operator Guide

Configure @Sophia_Bbot from scratch or reactivate after token rotation.

---

## Prerequisites

- Cloudflare Workers deployment live at `https://sophia-ai-factory.minhlong-rice.workers.dev`
- `wrangler` CLI authenticated (`npx wrangler whoami`)
- Telegram BotFather token for @Sophia_Bbot

### Get or rotate the BotFather token

1. Open Telegram, search `@BotFather`
2. Send `/mybots` → select **@Sophia_Bbot**
3. **API Token** → copy the token (format: `123456789:AAF...`)
4. If token is compromised: **Revoke current token** → regenerate

---

## Step 1 — Store the bot token and webhook secret in Wrangler

Both `TELEGRAM_BOT_TOKEN` and `TELEGRAM_WEBHOOK_SECRET` are **required** in production. If `TELEGRAM_WEBHOOK_SECRET` is unset, `POST /api/webhooks/telegram` fails closed with HTTP `500` (`{"error":"Webhook secret not configured"}`) and rejects incoming Telegram updates.

```bash
cd apps/sophia-ai-factory
npx wrangler secret put TELEGRAM_BOT_TOKEN
# Paste the BotFather token when prompted

# Generate a strong webhook secret (keep it in your password manager, never commit it):
openssl rand -hex 32

npx wrangler secret put TELEGRAM_WEBHOOK_SECRET
# Paste the generated 64-char hex secret when prompted
```

Verify both secrets are stored (names only — values are never printed):

```bash
npx wrangler secret list
# Should include: TELEGRAM_BOT_TOKEN and TELEGRAM_WEBHOOK_SECRET
```

---

## Step 2 — Register the webhook with Telegram

Replace `<TOKEN>` with your BotFather token and `<YOUR_WEBHOOK_SECRET>` with the exact `TELEGRAM_WEBHOOK_SECRET` stored in Step 1.

```bash
curl -sS --form-string "url=https://sophia-ai-factory.minhlong-rice.workers.dev/api/webhooks/telegram" \
     --form-string "secret_token=<YOUR_WEBHOOK_SECRET>" \
  "https://api.telegram.org/bot<TOKEN>/setWebhook"
```

Expected response:

```json
{"ok":true,"result":true,"description":"Webhook was set"}
```

Verify Telegram's webhook registration:

```bash
curl -sS "https://api.telegram.org/bot<TOKEN>/getWebhookInfo"
# Should show: "url": "https://sophia-ai-factory.minhlong-rice.workers.dev/api/webhooks/telegram"
```

Verify fail-closed webhook authentication (non-spending probe — must return `401`, never `200` dormant or `500`):

```bash
curl -s -o /dev/null -w "%{http_code}\n" -X POST \
  "https://sophia-ai-factory.minhlong-rice.workers.dev/api/webhooks/telegram" \
  -H "Content-Type: application/json" -d '{}'
# Expected: 401
# (200 = dormant: TELEGRAM_BOT_TOKEN unset; 500 = misconfigured: TELEGRAM_WEBHOOK_SECRET unset)
```

---

## Step 3 — Smoke test all commands

Open a Telegram chat with @Sophia_Bbot and send each command. Expected responses:

| Command | Expected response |
|---------|------------------|
| `/start` | Welcome message with quick-start instructions |
| `/help` | Full command reference list |
| `/campaign <topic>` | FSM starts: asks for campaign topic details |
| `/status` | Recent campaign status summary |
| `/results` | Latest campaign results |
| `/discover` | Trending affiliate offers discovery |
| `/subscribe` | Subscription / upgrade prompt |
| `/ticket <message>` | Support ticket created confirmation |
| `/cancel` | Clears any in-progress campaign flow |

---

## Troubleshooting

### Webhook delivery failures

Check Telegram's view of the webhook:

```bash
curl -sS "https://api.telegram.org/bot<TOKEN>/getWebhookInfo"
```

Look for `"last_error_message"` — common values:

- `"Wrong response from the webhook: 401 Unauthorized"` — `TELEGRAM_WEBHOOK_SECRET` mismatch. Re-run `setWebhook` with the matching `--form-string "secret_token=..."`.
- `"Wrong response from the webhook: 500"` — `TELEGRAM_WEBHOOK_SECRET` is missing in Cloudflare Workers secrets (or an unhandled runtime error occurred). Verify `npx wrangler secret list` includes `TELEGRAM_WEBHOOK_SECRET` and inspect `npx wrangler tail`.
- `"Connection timeout"` — webhook URL unreachable. Verify `curl -s -o /dev/null -w "%{http_code}\n" -X POST https://sophia-ai-factory.minhlong-rice.workers.dev/api/webhooks/telegram -H "Content-Type: application/json" -d '{}'` returns `401`.

### 401 responses

Cause: `TELEGRAM_WEBHOOK_SECRET` set in Wrangler does not match the `secret_token` registered with Telegram.

Fix:

```bash
# Re-run setWebhook with matching secret_token value
curl -sS --form-string "url=https://sophia-ai-factory.minhlong-rice.workers.dev/api/webhooks/telegram" \
     --form-string "secret_token=<SAME_VALUE_AS_WRANGLER_SECRET>" \
  "https://api.telegram.org/bot<TOKEN>/setWebhook"
```

### 500 responses (`Webhook secret not configured`)

Cause: `TELEGRAM_BOT_TOKEN` is configured, but `TELEGRAM_WEBHOOK_SECRET` is missing in Cloudflare Workers secrets.

Fix: Run `npx wrangler secret put TELEGRAM_WEBHOOK_SECRET` (Step 1), then register the matching `secret_token` with `setWebhook` (Step 2).

### Bot dormant — no responses

Cause: `TELEGRAM_BOT_TOKEN` not set. Webhook returns `{"ok":true}` silently and logs a warning.

Check Workers logs:

```bash
npx wrangler tail
# Look for: [telegram-webhook] TELEGRAM_BOT_TOKEN is not set
```

Fix: repeat Step 1.

### FSM state stuck (campaign flow frozen)

User is stuck mid-campaign flow. Reset their session:

```bash
# From Telegram as the user — send:
/cancel
```

If `/cancel` does not respond, the D1 `telegram_fsm_contexts` row may be stale. Delete manually:

```bash
npx wrangler d1 execute sophia-raas-db \
  --command "DELETE FROM telegram_fsm_contexts WHERE chat_id = '<CHAT_ID>'"
```

### Re-register webhook after token rotation

After revoking and regenerating the BotFather token:

1. Update Wrangler secret (Step 1) with the new token
2. Re-run `setWebhook` (Step 2) with the existing `TELEGRAM_WEBHOOK_SECRET` — old webhook is automatically invalidated by Telegram when the token changes
3. Re-smoke-test (Step 3)
