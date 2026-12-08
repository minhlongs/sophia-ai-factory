# Sophia AI Factory — Affiliate Video Public API v1 Contract

> **Base URL (Production):** `https://sophia-ai-factory.agencyos-openclaw.workers.dev`
> **API Version:** `v1` (`/api/v1/...`)
> **Scope:** Affiliate Video Factory ONLY (BYOK AI Video → YT Shorts / TikTok / IG Reels + `@Sophia_Bbot` → Affiliate Attribution & Payouts → NOWPayments / PayOS).

---

## Tóm tắt song ngữ (Tiếng Việt / English)

### Tiếng Việt (Dành cho CEO & Đối tác tích hợp)
Bộ **Public API v1** của Sophia AI Factory cho phép hệ thống bên ngoài hoặc đối tác tự động hóa quy trình **tạo chiến dịch video affiliate, theo dõi trạng thái phân phối, tạo link tracking, ghi nhận sử dụng (usage), kiểm tra hạn mức (quota), quản lý API key và nhận thông báo webhook**.

- **Cô lập đa khách hàng (Multi-Tenant Isolation):** Mọi yêu cầu đều xác thực bắt buộc (fail-closed `401`/`403`) và chỉ truy xuất dữ liệu thuộc đúng `tenant_id` / `user_id` của chủ tài khoản.
- **Bảo vệ chống lạm dụng:** Mọi endpoint đều có giới hạn tần suất (Rate Limiting, trả về `429` + header `X-RateLimit-*`) và kiểm tra dữ liệu đầu vào bằng Zod (`400`/`422`).
- **Bảo mật lỗi:** Hệ thống không bao giờ trả về lỗi SQL thô hoặc stack trace cho phía client.

### English (Overview)
The **Sophia AI Factory Public API v1** provides multi-tenant, fail-closed REST endpoints for automating affiliate video campaigns, distribution job monitoring, affiliate tracking links, usage metering, quota inspection, API key lifecycle, and outbound webhook subscriptions.

- **Fail-Closed Auth & Strict Tenant Scoping:** Every endpoint rejects unauthenticated calls (`401`) and enforces strict D1 `tenant_id` / `user_id` / `org_id` ownership (`403` / `404` on cross-tenant access).
- **Input Validation & SSRF Defense:** All path parameters and JSON bodies are validated with Zod; webhook and tracking URLs reject loopback, link-local metadata (`169.254.169.254`), and private CIDR hosts.
- **Sanitized Errors:** Internal database or runtime errors are logged server-side and returned as generic client-safe messages.

---

## Authentication Methods

| Method | Header / Mechanism | Used By |
|---|---|---|
| **Session Auth** | Cookie session or Better Auth headers (`getCurrentUser` / `getCurrentUserFromHeaders`) | `/api/v1/api-keys/**`, `/api/v1/distribute/jobs/[videoId]/status`, `/api/v1/tracking/links/**`, `/api/v1/usage`, `/api/v1/webhooks/**` |
| **Bearer RaaS License Key** | `Authorization: Bearer <raas_license_key>` (SHA-256 hashed lookup in `raas_licenses`) | `POST /api/v1/campaigns/create` |
| **Bearer JWT + Org Membership** | `Authorization: Bearer <jwt>` + optional `x-raas-agency-id` (must match caller's org & `:tenantId`) | `GET /api/v1/quota/[tenantId]` |
| **API Key Header** | `x-api-key: <api_key>` (SHA-256 hashed lookup in `raas_api_keys`) | `POST /api/v1/usage/batch` |

---

## Endpoint Reference

### 1. API Keys (`/api/v1/api-keys`)

| Method & Path | Auth | Rate Limit | Request Schema | Response |
|---|---|---|---|---|
| `GET /api/v1/api-keys` | Session | 60 req/min | — | `200 { keys: ApiKeyInfo[] }` (never exposes full key or hash) |
| `POST /api/v1/api-keys` | Session | 5 req/min | `{ name: string(1..64), permissions?: string[](max 20, each 1..64) }` | `201 { fullKey, keyId, prefix, id, createdAt }` (`fullKey` returned ONCE) |
| `DELETE /api/v1/api-keys/:id` | Session | 10 req/min | Path `:id` (`^[a-zA-Z0-9_-]{1,128}$`) | `204 No Content` / `404` if not owned by caller |
| `POST /api/v1/api-keys/:id/rotate` | Session | 5 req/min | Path `:id`, optional `{ name?: string(1..64) }` | `201 { fullKey, keyId, prefix, id, createdAt }` / `404` if not owned |

### 2. Campaigns (`/api/v1/campaigns/create`)

| Method & Path | Auth | Rate Limit | Request Schema | Response |
|---|---|---|---|---|
| `POST /api/v1/campaigns/create` | Bearer RaaS License Key | 30 req/min | `{ script: string(1..20000), title?: string(max 200), avatar_id?: string(max 128), voice_id?: string(max 128), userId?: string(max 128) }` | `201 { campaignId, status, message? }` (`403` if optional `userId` mismatches key owner; `429` if monthly quota exceeded) |

### 3. Distribution Status (`/api/v1/distribute/jobs/:videoId/status`)

| Method & Path | Auth | Rate Limit | Request Schema | Response |
|---|---|---|---|---|
| `GET /api/v1/distribute/jobs/:videoId/status` | Session | 60 req/min | Path `:videoId` (UUID) | `200 { jobs: Array<{ id, channelId, provider, status, attempts, lastError, updatedAt }> }` (`404` if video not owned; `lastError` redacts tokens & SQL errors; `Cache-Control: no-store`) |

### 4. Affiliate Tracking Links (`/api/v1/tracking/links`)

| Method & Path | Auth | Rate Limit | Request Schema | Response |
|---|---|---|---|---|
| `GET /api/v1/tracking/links` | Session | 60 req/min | — | `200 { links: TrackingLink[] }` (scoped to `tenant_id = user.id`) |
| `POST /api/v1/tracking/links` | Session | 30 req/min | `{ destinationUrl: public HTTP(S) URL (max 2048), affiliateId?: string(1..128), campaignId?: string(1..128) }` | `201 { id, shortUrl }` (`422` on private/metadata/non-HTTP(S) URL) |
| `GET /api/v1/tracking/links/:id` | Session | 60 req/min | Path `:id` (`^[a-zA-Z0-9_-]{1,128}$`) | `200 { ...link, clickCount }` (`404` if not owned) |
| `DELETE /api/v1/tracking/links/:id` | Session | 30 req/min | Path `:id` (`^[a-zA-Z0-9_-]{1,128}$`) | `200 { success: true }` (soft-delete `active = 0`, scoped by `id` + `tenant_id`) |

### 5. Usage Metering (`/api/v1/usage` & `/api/v1/usage/batch`)

| Method & Path | Auth | Rate Limit | Request Schema | Response |
|---|---|---|---|---|
| `POST /api/v1/usage` | Session | 60 req/min | `{ records: UsageRecord[](1..1000) }` — every record's `tenant_id` MUST equal authenticated `user.id` | `200 { total, accepted, rejected, results, timestamp }` (`403` on cross-tenant `tenant_id`) |
| `POST /api/v1/usage/batch` | `x-api-key` (SHA-256) | 10 req/min | `{ events: BatchUsageRecord[](1..1000) }` — server overrides `tenant_id` & `license_nonce` from authenticated API key | `200 { total, accepted, rejected, results, timestamp }` (`401` on invalid/inactive key) |
| `OPTIONS /api/v1/usage/batch` | Origin allowlist | — | CORS preflight (`Origin` header) | `204` if origin allowed, `403` otherwise |

### 6. Tenant Quota (`/api/v1/quota/:tenantId`)

| Method & Path | Auth | Rate Limit | Request Schema | Response |
|---|---|---|---|---|
| `GET /api/v1/quota/:tenantId` | Bearer JWT + Org Membership | 120 req/min (wrapper) + 100 req/min (tenant) | Path `:tenantId` (`^[a-zA-Z0-9_-]{1,128}$`), optional `x-raas-agency-id` | `200 { tenantId, tier, ...quota }` (`403` if caller's org membership or `x-raas-agency-id` mismatches `:tenantId`) |

### 7. Outbound Webhooks (`/api/v1/webhooks`)

| Method & Path | Auth | Rate Limit | Request Schema | Response |
|---|---|---|---|---|
| `GET /api/v1/webhooks` | Session + Org Scope | 60 req/min | Optional `?org_id=` (must match caller's org) | `200 { endpoints: MaskedWebhookEndpoint[] }` (secrets stripped; `403` on cross-tenant `org_id`) |
| `POST /api/v1/webhooks` | Session + Org Scope + RBAC (`canConfigureWebhooks`) | 20 req/min | `{ url: public HTTPS URL (max 2048), events: string[](1..20), description?: string(max 256), secret?: string(16..256), orgId?: string(1..128) }` | `201 { endpoint }` (secret shown ONCE; `400` on private/non-HTTPS URL; `403` on cross-tenant `orgId` or missing RBAC) |
| `GET /api/v1/webhooks/:id` | Session | 60 req/min | Path `:id` (`^[a-zA-Z0-9_-]{1,128}$`) | `200 { endpoint }` (`404` if not owned) |
| `PATCH /api/v1/webhooks/:id` | Session + RBAC (`canConfigureWebhooks`) | 30 req/min | `{ active?: boolean, events?: WebhookEvent[](min 1), description?: string(max 256) }` | `200 { endpoint }` (`403` if viewer; `404` if not owned) |
| `DELETE /api/v1/webhooks/:id` | Session + RBAC (`canConfigureWebhooks`) | 30 req/min | Path `:id` | `204 No Content` (`403` if viewer; `404` if not owned) |
| `POST /api/v1/webhooks/:id/test` | Session + RBAC (`canConfigureWebhooks`) + SSRF pre-send guard | 5 req/min | Path `:id` | `200 { result: { success, httpStatus?, error? } }` (`400` if unsafe URL; `403` if viewer; `404` if not owned) |
| `GET /api/v1/webhooks/:id/attempts` | Session | 60 req/min | Path `:id` | `200 { attempts: WebhookAttempt[] }` (latest 50, filtered by `tenantId === user.id`) |

---

## Standard Error Codes

| HTTP Status | Meaning |
|---|---|
| `400` | Invalid JSON, path parameter, or Zod schema validation failure |
| `401` | Missing, expired, revoked, or invalid credentials |
| `403` | Authenticated caller lacks org/RBAC permission or attempted cross-tenant access |
| `404` | Resource does not exist or belongs to another tenant (anti-enumeration) |
| `422` | Semantic validation failure (e.g., unsafe/private tracking destination URL) |
| `429` | Rate limit or monthly campaign quota exceeded (check `X-RateLimit-*` headers) |
| `500` | Sanitized internal server error (no raw SQL or stack trace exposed) |
| `503` | D1 database binding temporarily unavailable |
