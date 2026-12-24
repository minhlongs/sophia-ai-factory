# GEC Team SOP: `heygen-com/hyperframes` (Apache-2.0) Lab & Sophia Hybrid Sandwich Pipeline

> **Version:** 1.0 · **Scope:** GEC Engineering & Creative Production Team · **Bilingual (`VI` + `EN`)**
> **Upstream Repository:** `https://github.com/heygen-com/hyperframes` (Apache-2.0 Core)
> **Production Target:** Sophia AI Factory (`https://aff.mekongmind.com`) — Browser GPU WebCodecs `60fps` (`$0.00` Server COGS)

---

## 1. Ranh Giới Kiến Trúc / Architecture Boundary

### Tiếng Việt (VI)
1. **Không bao giờ chạy `@hyperframes/producer` trên Cloudflare Workers:**
   - `@hyperframes/producer` phụ thuộc vào `puppeteer` + Chromium headless + `FFmpeg` và yêu cầu shared memory lớn (`--shm-size=2g`).
   - Cloudflare Workers là V8 isolate không có binary hệ thống, không có Chromium và không có FFmpeg. Mọi thử nghiệm CLI của `heygen-com/hyperframes` **chỉ được phép chạy trong sandbox cục bộ trên Mac M1 Max** của đội GEC hoặc container Cloud Run tùy chọn có cấu hình `--shm-size=2g`.
2. **Production trên `aff.mekongmind.com` dùng 100% Browser GPU WebCodecs (`$0.00` COGS):**
   - Sophia AI Factory triển khai 6 khối Motion SaaS Apache-2.0 ngay trên `<canvas>` của trình duyệt và nén thành file `.mp4` chuẩn H.264 (`avc1.42E028` / `avc1.4D4028` / `avc1.640028`) ở tốc độ `60fps` hoặc `30fps` thông qua **Browser GPU WebCodecs** (`VideoEncoder` + `VideoFrame` + `muxAvc1Mp4`).
   - Chi phí hạ tầng máy chủ = **$0.00 COGS**, dung lượng upload R2 = **0 bytes**.

### English (EN)
1. **Never run `@hyperframes/producer` inside Cloudflare Workers V8 isolates:**
   - `@hyperframes/producer` requires `puppeteer`, headless Chromium, `FFmpeg`, and `--shm-size=2g` shared memory.
   - Cloudflare Workers V8 isolates cannot execute native binaries or Chromium. All upstream HyperFrames CLI experiments **must run strictly inside isolated local Mac M1 Max sandboxes** or optional Cloud Run containers provisioned with `--shm-size=2g`.
2. **Production on `aff.mekongmind.com` runs 100% Browser GPU WebCodecs (`$0.00` COGS):**
   - Sophia runs the Apache-2.0 SaaS motion blocks natively at `60fps` / `30fps` (`1080×1920` `9:16` Shorts & `1920×1080` `16:9` YouTube Pillar) directly on the user's browser GPU via `HyperFramesMotionStudioCard`, producing instant downloadable `.mp4` clips at `$0.00` server COGS and `0` bytes R2 storage.

| Layer / Runtime | Allowed Workload | Forbidden Workload | Server COGS |
| :--- | :--- | :--- | :--- |
| **GEC Local Mac M1 Max / Cloud Run (`--shm-size=2g`)** | Offline `npx hyperframes init/preview/render`, visual R&D, JSON timing extraction | Production customer request handling | Lab only |
| **Cloudflare Workers (`aff.mekongmind.com`)** | Next.js 16 App Router, D1 metadata, Auth, Inngest orchestration | `puppeteer`, Chromium, `FFmpeg`, `@hyperframes/producer` | Edge only |
| **Customer Browser GPU (WebCodecs)** | `<HyperFramesMotionStudioCard />` 60fps H.264 MP4 export | Paid upstream telemetry / HeyGen Pro upsells | **$0.00** |

---

## 2. Hàng Rào Zero-Paywall & Zero-Telemetry / Zero-Paywall & Zero-Telemetry Guardrail

### ⚠️ Cảnh Báo Bắt Buộc Cho Kỹ Sư GEC / Mandatory Warning for GEC Engineers

- **KHÔNG sử dụng lệnh upstream `reverse-any-video`** trong quy trình GEC hoặc sản phẩm Sophia:
  - Lệnh `reverse-any-video` kích hoạt **HeyGen Pro paywall**, gửi telemetry qua **`npx hyperframes events`**, và chèn luồng **HeyGen Avatar upsell** trái với nguyên tắc Zero-Paywall / BYOK của Sophia.
- **DO NOT run upstream `reverse-any-video`:**
  - It triggers a HeyGen Pro paywall, dispatches telemetry via `npx hyperframes events`, and injects HeyGen Avatar upsells.

### Luồng Thay Thế 100% Offline Apache-2.0 + Hybrid Sandwich (`25%` A-Roll / `75%` B-Roll)

1. **Chạy thuần offline/local Apache-2.0 CLI trong GEC Lab:**
   ```bash
   # Khởi tạo project cục bộ (không đăng nhập HeyGen, không chạy reverse-any-video / events)
   npx hyperframes init gec-saas-broll-lab
   cd gec-saas-broll-lab
   npx hyperframes preview
   npx hyperframes render --fps 60 --output ./out/broll-60fps.mp4
   ```
2. **Phân tích nhịp cắt cục bộ không cần API trả phí:**
   - Sử dụng helper nội bộ của Sophia **`analyzeFrameLumaAndCutBoundaries`** (được đóng gói trong nhánh hội tụ Wave-18A `src/seed/video/hyperframes-blocks`) để phát hiện điểm cắt nhịp luma và xuất mảng JSON mốc khung hình (`[{ "frame": 83, "label": "BEAT CUT" }]`).
3. **Công thức Hybrid Sandwich `1-Key FAL_KEY` (`25%` Human A-Roll + `75%` Vector HyperFrames B-Roll):**
   - **25% Flagship Human A-Roll:** Khách hàng tự nạp `1-Key FAL_KEY` (BYOK) để chạy **`Kling Avatar v2 Pro`** + **`Veo 3.1 Full`** + **`Flux 1.1 Pro Ultra Raw`** tạo đoạn mở đầu (Hook) & kết thúc (CTA) người thật sắc nét.
   - **75% Vector-Sharp HyperFrames SaaS UI & ROI B-Roll:** Xuất trực tiếp 6 khối Motion (`apple_money_count`, `app_showcase_3d`, `bar_chart_race_roi`, `ai_chat_reveal`, `code_terminal_2026`, `kinetic_3d_caption_orbit`) bằng `<HyperFramesMotionStudioCard />` ở `60fps` WebCodecs (`$0.00` COGS) rồi ghép vào Sophia Flow NLE.

---

## 3. Quy Trình Kiểm Chuẩn 5 Bước GEC / 5-Step GEC Benchmark Checklist

### Bước 1 / Step 1 — Khởi Tạo Sandbox Cô Lập (`--shm-size=2g`)
- Trên Mac M1 Max: tạo thư mục tạm sạch ngoài repo Sophia (`mkdir -p /tmp/gec-hyperframes-lab`).
- Nếu chạy Docker/Cloud Run tùy chọn: bắt buộc gắn `--shm-size=2g`:
  ```bash
  docker run --rm --shm-size=2g -v /tmp/gec-hyperframes-lab:/work node:22-slim \
    bash -lc "cd /work && npx hyperframes render --fps 60"
  ```
- Xác nhận không có request mạng nào tới endpoint telemetry (`npx hyperframes events` bị cấm tuyệt đối).

### Bước 2 / Step 2 — Quy Tắc Cắt Ngắn Timestamp `frame ÷ fps` (6 Chữ Số Thập Phân)
- **Quy tắc bắt buộc (Truncation, KHÔNG làm tròn lên):**
  - Mọi mốc thời gian khung hình phải tính bằng cắt ngắn (truncate) tới đúng 6 chữ số thập phân:
    ```text
    frame = 83, fps = 30  =>  83 / 30 = 2.7666666...  =>  2.766666s  (KHÔNG làm tròn thành 2.766667s)
    frame = 60, fps = 60  =>  60 / 60 = 1.000000s
    ```
  - Công thức chuẩn trong Sophia (`formatTruncatedFrameTimestamp`):
    ```ts
    const microSeconds = Math.trunc((frame * 1_000_000) / fps);
    ```

### Bước 3 / Step 3 — Kiểm Thử Dấu Tiếng Việt `Google Sans Flex` (`line-height >= 1.38`)
- Kiểm tra mọi tiêu đề có tổ hợp dấu kép tiếng Việt (ví dụ: *"Hỗ trợ chuyển đổi doanh thu Affiliate tự động — Ưu đãi Độc quyền"*):
  - Font UI/KPI: **`Google Sans Flex`** (`tabular-nums` cho số doanh thu/phần trăm).
  - Font kỹ thuật/mã giảm giá/timestamp: **`JetBrains Mono`** (tuyệt đối không dùng monospace chỉ vì giá trị là số KPI).
  - `line-height` bắt buộc `>= 1.38` (`1.42` trong Canvas2D painter & `leading-relaxed` trong `.tsx`) để không bị cắt đỉnh dấu sắc/hỏi/ngã hoặc chân dấu nặng.

### Bước 4 / Step 4 — Kiểm Tra Vùng An Toàn `9:16` & `16:9` (Safe-Zone Check)
- **`9:16` Shorts / TikTok / Reels (`1080×1920`):**
  - Lề trên `>= 210px`, lề dưới `>= 340px` (tránh bị che bởi thanh mô tả & nút Like/Comment TikTok), lề trái/phải `>= 84px`.
- **`16:9` YouTube Pillar (`1920×1080`):**
  - Lề trên/dưới `>= 96px`, lề trái/phải `>= 120px`.
- Kiểm tra cả 2 chủ đề màu DS-MKT-01: **Cinema Dark Room** (mặc định) và **Executive Studio Ivory** (sáng), đảm bảo không có mã hex cứng trong `.tsx` (`npm run check:color-tokens` = `0` vi phạm).

### Bước 5 / Step 5 — Bàn Giao JSON Preset Vào Sophia Studio (`<HyperFramesMotionStudioCard />`)
- Xuất danh sách điểm cắt nhịp JSON (ví dụ ở `30fps`) từ bước phân tích luma (`analyzeFrameLumaAndCutBoundaries` — hội tụ Wave-18A):
  ```json
  [
    { "frame": 0, "timeSec": 0.0, "label": "HOOK IN" },
    { "frame": 83, "timeSec": 2.766666, "label": "BEAT CUT" },
    { "frame": 90, "timeSec": 3.0, "label": "COUPON CTA" }
  ]
  ```
- Dán trực tiếp mảng JSON vào ô **Mốc cắt GEC Lab JSON / GEC Lab Frame-Cut JSON** trên `<HyperFramesMotionStudioCard />`.
- Tua thanh scrubber để xác minh từng mốc `F083 · 2.766666s`, sau đó bấm **`⚡ Xuất Clip B-Roll MP4 60fps ($0.00 WebCodecs)`** để xuất file `.mp4` H.264 và chuyển thẳng sang Sophia Flow NLE qua callback `onBrollMp4Exported`.

---

## 4. Tiêu Chí Nghiệm Thu GEC / GEC Sign-Off Criteria

- [ ] `0` lệnh `reverse-any-video` và `0` lệnh `npx hyperframes events` trong log phiên lab.
- [ ] Timestamp khớp quy tắc cắt ngắn 6 chữ số thập phân (`83 / 30` → `2.766666s`).
- [ ] Tiếng Việt hiển thị đủ dấu với `Google Sans Flex` và `line-height >= 1.38`.
- [ ] Cả 2 khung hình `1080×1920` (`9:16`) và `1920×1080` (`16:9`) không bị tràn safe-zone.
- [ ] File `.mp4` xuất từ trình duyệt phát mượt trên QuickTime, Chrome, TikTok và YouTube Shorts với `$0.00` chi phí server.
