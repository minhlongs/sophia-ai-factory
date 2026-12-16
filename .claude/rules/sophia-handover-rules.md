# Sophia Handover Rules

> Client-facing quality rules for Sophia AI Factory (**Affiliate Video ONLY**).

## Client Profile
- Non-technical CEOs — keep all customer docs simple, bilingual (Vietnamese + English), step-by-step, with zero developer jargon.

## Protected Flows (DO NOT BREAK)
1. **Setup Wizard** — BYOK API key onboarding (OpenRouter, ElevenLabs, D-ID, HeyGen).
2. **Telegram Bot (`@Sophia_Bbot`)** — primary customer interface (`/campaign`, `/status`, `/results`); breaking webhook auth silently disables commands with no alerting.
3. **Payment Flow & Geo Policy** — **NOWPayments (USDT)** is the primary and sole active checkout provider (IPN webhook → tier activation). **Vietnam IP geo-block** is active by default (with revocable HMAC-signed bypass passes for authorized access). **PayOS** is retained only for legacy IPN webhook reconciliation (disabled for new checkouts). Polar.sh and PayPal remain **banned** (Polar rejected this product category).

## Change Rules
- Keep customer-facing docs bilingual (VN+EN) and UI responsive.
- Never remove or break existing public API routes.
- Never hardcode API keys (use env vars + encryption; leaked BYOK keys expose customer funds directly).
