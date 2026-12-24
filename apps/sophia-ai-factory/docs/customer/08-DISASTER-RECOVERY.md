# 08. Closed-Loop S2S Attribution, <4KB Micro-Bridge & Disaster Recovery Guide
# 08. Cẩm Nang Đối Soát S2S Khép Kín, Micro-Bridge <4KB & Phục Hồi Sự Cố

> **Target Audience / Đối Tượng:** CEOs, Affiliate Managers & Infrastructure Operators / CEO, Quản Lý Affiliate & Vận Hành Hạ Tầng  
> **Platform URL / Địa Chỉ Nền Tảng:** `https://aff.mekongmind.com`  
> **Last Verified / Cập Nhật Chuẩn:** `2026-12-23` (Waves 9–11 Global Standard)

---

## 1. Objective / Mục Tiêu

**English:** Guarantee lossless affiliate click & S2S conversion tracking across mobile in-app WebViews using the **`<4KB` Edge Coupon-Lock Micro-Bridge** (`/api/track/[id]`) + `persona_hook_vault`, and maintain verifiable Pure-Data D1/R2 disaster recovery (`RPO <= 24h`, `RTO <= 15m`).

**Tiếng Việt:** Đảm bảo đối soát click & hoa hồng S2S không thất thoát trên trình duyệt trong ứng dụng di động nhờ **`<4KB` Edge Coupon-Lock Micro-Bridge** (`/api/track/[id]`) + `persona_hook_vault`, đồng thời duy trì quy trình phục hồi Pure-Data D1/R2 (`RPO <= 24h`, `RTO <= 15m`).

---

## 2. 9-Network `subid-tracker.ts` Map & Extracting Your `affiliateCode`
ZAi Deal Radar v2 fingerprints **17 affiliate networks** automatically. After selecting a `PRIORITY (85–100)` SaaS offer, extract your creator-owned **`affiliateCode`** and paste it into `/video-studio`:

| Network | Auto-Detected Domains | Ref Param (`affiliateCode`) | Sub-ID Param | Real URL → Value to Paste |
|---|---|---|---|---|
| **`PARTNERSTACK`** | `partnerstack.com`, `grsm.io` | `ps_partner_key` | `ps_xid` | `https://grsm.io/ig8a7pwo482m` → `ig8a7pwo482m` |
| **`FIRSTPROMOTER`** | `firstpromoter`, `fpr=` | `fpr` | `fp_sub` | `https://app.saas.com?fpr=alex99` → `alex99` |
| **`REWARDFUL`** | `rewardful`, `via=` | `via` | `campaign` | `https://tool.io?via=alex-ops` → `alex-ops` |
| **`DUB`** | `dub.co`, `dub.sh`, `dub_id=` | `via` | `dub_id` | `https://dub.sh/saas?via=alex` → `alex` |
| **`TOLT`** | `tolt.io`, `tolt.co`, `tolt_referral=` | `via` | `tolt_id` | `https://app.ai?via=creator01` → `creator01` |
| **`IMPACT`** | `impact.com`, `sjv.io`, `pxf.io` | `subId1` | `subId2` | `https://brand.sjv.io/c/12345?subId1=alex01` → `alex01` |
| **`BINANCE`** | `binance.com` | `ref` | `sub_id` | `https://accounts.binance.com/register?ref=CPA_001` → `CPA_001` |
| **`BYBIT`** | `bybit.com` | `affiliate_id` | `sub_id` | `https://partner.bybit.com/b/alex?affiliate_id=77889` → `77889` |
| **`GENERIC`** | Any other SaaS domain | `ref` | `sub_id` | `https://vendor.com?ref=mycode` → `mycode` |

---

## 3. `<4KB` Edge Coupon-Lock Micro-Bridge & Copy-Paste S2S Postback Endpoints
- **Micro-Bridge Route:** `https://aff.mekongmind.com/api/track/[8-char-id]?cid=[campaign_id]` — detects TikTok/IG/FB in-app WebViews and renders a `<4KB` CSP-clean Coupon-Lock page (1-tap Vanity Coupon copy + external browser redirect), logging `tracking_clicks.country` (for **Live Geo-Traffic Language Radar**) and syncing conversions to **`persona_hook_vault`** (auto-demoting dead hooks at `>= 30 clicks, 0 conversions`).
- **HMAC-Verified S2S Postback URLs:**
  - PartnerStack: `https://aff.mekongmind.com/api/postback/partnerstack`
  - Rewardful: `https://aff.mekongmind.com/api/postback/rewardful`
  - Dub: `https://aff.mekongmind.com/api/postback/dub`
  - FirstPromoter: `https://aff.mekongmind.com/api/postback/firstpromoter`
  - Tolt: `https://aff.mekongmind.com/api/postback/tolt`
  - Binance: `https://aff.mekongmind.com/api/postback/binance`
  - Bybit: `https://aff.mekongmind.com/api/postback/bybit`

---

## 4. Business Continuity, Multi-Cloud Failover & Pure-Data D1 Recovery
- **AI Provider Outage:** Configure `FAL_KEY` + optional `WaveSpeedAI` + `Replicate` (`TRIAD-1` automatic failover) at `/dashboard/settings?tab=apiKeys`; Tab 2 WebCodecs GPU NLE (`$0.00`) continues working offline in your browser.
- **Media Protection:** Raw MP4s archive directly to your own **10 GB Free Cloudflare R2 (BYOS)** bucket (`/dashboard/settings?tab=storage`) — Sophia holds **0 bytes of MP4**.
- **D1 Database Backup (`RPO <= 24h`, `RTO <= 15m`):** Daily D1 snapshots roll into Cloudflare R2 with 30-day lifecycle retention and one-command restore via `wrangler d1 execute`.

---

## 5. Hướng Dẫn Đối Soát S2S & Phục Hồi Sự Cố Bằng Tiếng Việt
1. **Tách Đúng `affiliateCode` & Bọc Link Micro-Bridge:** Sau khi chọn kèo từ 17 mạng trên ZAi Deal Radar v2, tách đúng `affiliateCode` theo bảng 9 mạng `subid-tracker.ts` ở trên. Mọi link đi qua `https://aff.mekongmind.com/api/track/[id]?cid=[campaign_id]` tự bật **`<4KB` Edge Coupon-Lock Micro-Bridge** trên WebView TikTok/IG/FB, ghi `tracking_clicks.country` và đồng bộ S2S về `persona_hook_vault` (tự hạ hook chết ở `>= 30 clicks, 0 conversions`).
2. **Dán URL S2S Postback:** Copy đúng 1 trong 7 endpoint `/api/postback/{partnerstack,rewardful,dub,firstpromoter,tolt,binance,bybit}` kèm khóa bí mật HMAC vào cổng đối tác của bạn.
3. **Dự Phòng & Phục Hồi (`RPO <= 24h`, `RTO <= 15m`):** Khi nhà cung cấp AI gặp sự cố, `TRIAD-1` tự chuyển `fal-ai` → `WaveSpeedAI` → `Replicate` và Tab 2 WebCodecs (`$0.00`) vẫn chạy bình thường trên trình duyệt. D1 được sao lưu hằng ngày lên R2 (lưu 30 ngày) và MP4 gốc nằm an toàn trong kho BYOS R2 riêng của bạn.
