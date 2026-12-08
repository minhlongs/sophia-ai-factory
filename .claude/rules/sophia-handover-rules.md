# Sophia Handover Rules

> Client-facing quality rules for Sophia AI Factory (**Affiliate Video ONLY**).

## Client Profile
- Non-technical CEOs — keep all customer docs simple, bilingual (Vietnamese + English), step-by-step, with zero developer jargon.

## Protected Flows (DO NOT BREAK)
1. **Setup Wizard** — BYOK API key onboarding (OpenRouter, ElevenLabs, D-ID, HeyGen).
2. **Telegram Bot (`@Sophia_Bbot`)** — primary customer interface (`/campaign`, `/status`, `/results`); breaking webhook auth silently disables commands with no alerting.
3. **Payment Flow** — NOWPayments IPN webhook → tier activation. Polar.sh and PayPal are **banned** (Polar rejected this product category).

## Change Rules
- Keep customer-facing docs bilingual (VN+EN) and UI responsive.
- Never remove or break existing public API routes.
- Never hardcode API keys (use env vars + encryption; leaked BYOK keys expose customer funds directly).
