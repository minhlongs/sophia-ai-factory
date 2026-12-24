# Sophia Handover Rules

> Client-facing quality rules for Sophia AI Factory (**Affiliate Video ONLY**).

## Client Profile & Pre-Provisioned Handover User
- Non-technical CEOs — keep all customer docs simple, bilingual (Vietnamese + English), step-by-step, with zero developer jargon.
- **Canonical Zero-Payment MASTER Handover User**: `alexnguyen` (`alexnguyen2304@gmail.com`, `role='user'` — NOT admin, `tier='MASTER'` active in isolated org `027465ad-bad7-4e27-af71-fe984a49fded`). **NEVER** use or confuse with `longnguyen` (`longtho638@gmail.com`) or `locnguyen`.

## Protected Flows (DO NOT BREAK)
1. **Setup Wizard** — BYOK API key onboarding (OpenRouter, ElevenLabs, D-ID, HeyGen).
2. **Telegram Bot (`@Sophia_Bbot`)** — primary customer interface (`/campaign`, `/status`, `/results`); breaking webhook auth silently disables commands with no alerting.
3. **Payment Flow & Geo Policy** — Active checkout/payouts = **NOWPayments (USDT) ONLY** (IPN webhook → tier activation). ALL Vietnam payment/QR rails (`PayOS`, `VietQR`, `NAPAS 247`, `pilot_14d`) are **HIDDEN ON STANDBY** (`FEATURE_PAYOS="false"`, dormant backend routes fail-closed `503`). **Vietnam IP geo-block** is active by default (with revocable HMAC-signed bypass passes for authorized access). Polar.sh and PayPal remain **banned** (Polar rejected this product category).

## Change Rules
- Keep customer-facing docs bilingual (VN+EN) and UI responsive.
- Never remove or break existing public API routes.
- Never hardcode API keys (use env vars + encryption; leaked BYOK keys expose customer funds directly).
