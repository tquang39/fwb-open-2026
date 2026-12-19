# FWB OPEN 2026 — Friends With Badminton

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?logo=tailwindcss&logoColor=white)
![Firebase](https://img.shields.io/badge/Firebase_RTDB-11-FFCA28?logo=firebase&logoColor=black)
![Vercel](https://img.shields.io/badge/Deploy-Vercel-000000?logo=vercel&logoColor=white)
![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)

> **Đập nhau cuối năm** · Chủ Nhật, `20.12.2026` · **2 sân (`Sân 7` & `Sân 8`)** · 2 tiếng · **15 VĐV / 8 cặp Đôi Nam Nữ** · **17 trận / 9 lượt** · **16 huy chương** (2 Vàng · 2 Bạc · 12 Đồng).

**Web App quản lý giải cầu lông mini nội bộ thời gian thực (Mobile-First)** — không bắt người chơi đăng nhập, đồng bộ tỉ số, trạng thái gọi trọng tài, vị trí giao cầu BWF và popup vinh danh tức thì trên mọi điện thoại ngoài sân.

- **Live Demo:** https://fwb-open-2026.vercel.app

> **Lưu ý phạm vi sử dụng:** Ứng dụng hiện được xây dựng riêng cho **nhu cầu nội bộ** của giải **FWB OPEN 2026**, vì vậy **chưa có giao diện chỉnh sửa cặp đấu, đổi tên VĐV hay tải/thay ảnh thi đấu trực tiếp trên web** *(trang `/admin` hiện chỉ hỗ trợ bốc thăm chia lại Bảng A/B từ danh sách cặp cố định và chọn tổ trọng tài)*. Nếu muốn tùy biến cho giải khác hoặc cập nhật danh sách/ảnh, vui lòng chỉnh trực tiếp tại `src/lib/seed.ts`, `src/lib/playerPhotos.ts`, `public/players/` và `public/players-cutout/`.

---

## Mục lục

1. [Tổng quan & Kiến trúc](#1-tổng-quan--kiến-trúc)
2. [Tính năng nổi bật](#2-tính-năng-nổi-bật)
3. [Thể thức giải đấu & Cơ cấu 16 huy chương](#3-thể-thức-giải-đấu--cơ-cấu-16-huy-chương)
4. [Công nghệ sử dụng](#4-công-nghệ-sử-dụng)
5. [Cấu trúc thư mục](#5-cấu-trúc-thư-mục)
6. [Cài đặt & Chạy Local](#6-cài-đặt--chạy-local)
7. [Scripts & Kiểm thử](#7-scripts--kiểm-thử)
8. [Triển khai & Bảo mật sau giải](#8-triển-khai--bảo-mật-sau-giải)
9. [Tác giả](#9-tác-giả)
10. [Giấy phép (License)](#10-giấy-phép-license)

---

## 1. Tổng quan & Kiến trúc

- **Single Source of Truth:** Toàn bộ bảng xếp hạng, slot nhánh đấu Playoff, bục trao giải, số trận trọng tài (`mainRefCount`) và thống kê vui đều được tính bằng **pure functions ở phía client** từ duy nhất node `/matches` trên Firebase Realtime Database, đảm bảo không bao giờ lệch số giữa các máy.
- **Khóa thiết bị 1–1 & Chống rớt mạng 4G:**
  - Dùng Firebase `runTransaction` để khóa chặt `1 sân = tối đa 1 máy trọng tài` và `1 máy = chỉ giữ 1 sân`.
  - **Không dùng `onDisconnect()`** để tránh tự nhả khóa khi sóng 4G chập chờn ngoài sân.
  - Lưu tạm state chấm điểm + `deviceId` (UUID) vào `localStorage` và tự đồng bộ lại ngay khi có mạng.
- **Local Demo Mode:** Khi không có `.env`, app tự động chạy ở chế độ Demo đồng bộ nhiều tab bằng `localStorage` + `BroadcastChannel`.

---

## 2. Tính năng nổi bật

### Sân trực tiếp (`Sân Live`)
- **2 chế độ xem sân (`GlassTabs`):**
  - **`Sân 3D` (mặc định):** Sân cầu isometric phối cảnh (`LiveCourt3DStage`) với quỹ đạo cầu bay GSAP `MotionPathPlugin`, ô giao cầu phát sáng, hiệu ứng nháy điểm & chuỗi thắng (`Streak`).
  - **`Chiến thuật` (Top-Down Live Radar):** Mặt sân xanh ngọc SVG nhìn từ trên xuống (`LiveCourtRadarStage`) với 4 chấm vị trí VĐV đứng đúng ô **Phải (Chẵn) / Trái (Lẻ)** theo `replaySetState`, tự trượt đổi ô bằng **GSAP `Flip`**, ô người giao phát sáng vàng đồng + quả cầu bay nét đứt chéo sân qua lưới sang người đỡ.
- **Banner `Chờ trọng tài`:** Nháy nhẹ khi Sân 7 hoặc Sân 8 chuyển sang `HANDOFF`, nhấn mạnh khi đến lượt bạn.
- **Cá nhân hóa *"Của tôi"* & Onboarding (`PlayerIdentityModal`):** Chọn tên lần đầu mở web để ghim nhắc lịch đánh & lượt làm trọng tài; có chế độ tắt nhanh cho 2 máy trọng tài (`referee_kiosk`).
- **Timeline 9 lượt & Ma trận lịch vòng bảng:** Chuyển lượt mượt bằng `GlassTabs` + GSAP `Flip` kèm `GroupScheduleMatrix` cập nhật trực tiếp theo kết quả.

### Bảng & Nhánh (`BracketPage`)
- **BXH Bảng A & Bảng B:** Tính tự động theo **tỉ lệ thắng (`Win Rate`)** → hiệu số điểm → tổng điểm ghi → đối đầu trực tiếp *(phù hợp thể thức 8 cặp có `Lưu` đánh đôi `B2`/`B4`)*.
- **Sơ đồ nhánh đấu (`BracketVertical`):** Thích ứng dọc trên điện thoại (không cần cuộn ngang) và ngang trên tablet/desktop cho cả **Nhánh Vô Địch (Top 1–4)** và **Nhánh Phân Hạng (Hạng 5–8)**, tự điền tên cặp ngay khi có kết quả.
- **Bục trao giải & Thông báo cuối giải:** Tự nổi lên kèm pháo giấy (`canvas-confetti`) khi giải khép lại, tích hợp nút mở xuất ảnh kỷ niệm 9:16.

### Trọng tài (`RefereePage` — 2 máy cố định)
- **Mã sân mặc định:** **Sân 7 (`4108`)** · **Sân 8 (`7295`)** *(sửa được trên `/admin`)*.
- **Vòng lặp 3 trạng thái:** `HANDOFF` (bàn giao, gọi đúng trọng tài) → `IN_PROGRESS` (chấm điểm `+1`, `Undo`, đổi bên, `Screen Wake Lock`, nhắc đổi sân / deuce / Match point) → `WAITING` (chờ kết quả sân kia / tối ưu lịch thông minh).
- **Trợ lý giao cầu đánh đôi chuẩn BWF:** Replay từ `pointHistory` hiển thị chính xác người giao và ô `Phải (Chẵn)` / `Trái (Lẻ)`, kèm nút sửa vị trí tay phòng khi bấm nhầm.

### Popup Vinh Danh Real-time (`MatchWinnerPopup`)
- Tự động bật **Popup Pop-Out Cutout + WebGL2 Liquid Glass** trên máy VĐV & khán giả mỗi khi một trận chuyển sang `finished` (tự xếp hàng đợi nếu 2 sân xong cùng lúc; **tắt hoàn toàn** trên 2 máy trọng tài, `referee_kiosk` và `/admin`).
- Kèm **âm thanh Web Audio API** (3 cấp độ fanfare), **rung haptic** trên Android (bù hiệu ứng micro-shake GSAP trên iPhone Safari), pháo giấy, nút **Bật/Tắt loa** trên header và thanh đếm ngược **tự đóng sau 6 giây**.

### Xuất ảnh kỷ niệm 9:16 (`1080 × 1920`)
- 3 mẫu xuất PNG chuẩn Story Facebook / Instagram (hỗ trợ tải về & Web Share API), tận dụng ảnh tách nền trong `public/players-cutout/`:
  1. **Bục giải (3D Cutout):** Top 1–3 tách nền đứng trực tiếp trên bục kim loại 3D + Hạng 4–8 dạng thẻ kính mờ.
  2. **Cặp đôi (Hero Duo):** 2 VĐV tách nền cỡ lớn, watermark phía sau lưng, biển kim loại 3D & 3 ô thống kê kính mờ.
  3. **Cá nhân (Depth Layer):** Chân dung tách nền nổi trước lớp chữ tên & hạng kim loại khổng lồ, kèm pill đồng đội & thống kê trọng tài.
- VĐV chưa có ảnh tự động hiển thị huy hiệu kính ánh vàng đồng chữ cái đầu.

### Trang Ban Tổ Chức (`/admin`)
- Mở trực tiếp qua **`/admin`** hoặc **chạm 5 lần vào logo FWB** ở góc trên bên trái.
- Khóa bằng mã PIN `VITE_ADMIN_PIN` (mặc định `202699`).
- Tính năng: **Bốc thăm chia bảng**, tích chọn **tổ trọng tài cố định**, đổi giờ bắt đầu & mã sân, **Gỡ khóa máy (`Force Unlock`)**, bỏ qua chờ, sửa/chốt nhanh từng trận, chốt thứ hạng vòng bảng thủ công khi hòa sạch chỉ số, **Thử Popup Vinh Danh & Âm thanh**, và **Đặt lại toàn bộ giải về `0–0`** (xác nhận 2 bước).

---

## 3. Thể thức giải đấu & Cơ cấu 16 huy chương

### Danh sách 8 cặp Đôi Nam Nữ (15 VĐV)
- **Bảng A (4 cặp):** `A1` Vân – Hiếu · `A2` Oanh – Thắng · `A3` Ngân – Tùng · `A4` Thương – Tuấn Anh
- **Bảng B (4 cặp):** `B1` Hoài – Đức · `B2` Bình – Lưu · `B3` Huyền – Long · `B4` Ny Lưu – Lưu *(Lưu đánh 2 cặp — không đấu nội bộ `B2 vs B4`)*

### Luật điểm, Xếp hạng & Trọng tài
- **Tổng 17 trận / 9 lượt:** Vòng bảng 11 trận (Bảng A: 6, Bảng B: 5) + Knock-out & Phân hạng 6 trận (BK1, BK2, Tranh 5–6, Tranh 7–8, Chung kết, Tranh Hạng 3–4).
- **Luật tính điểm:** Toàn bộ 17 trận đánh **1 set chạm 21**, thắng cách 2 điểm, **không giới hạn điểm trần** *(đổi sân khi chạm 11)*.
- **Tiêu chí xếp hạng:** Tỉ lệ thắng (`Win Rate`) → Hiệu số điểm → Tổng điểm ghi → Đối đầu trực tiếp *(kèm quy tắc ưu tiên Top 2 nếu 2 cặp của `Lưu` cùng lọt Top 2)*.
- **Tổ trọng tài cố định mặc định (6 VĐV):** `Hiếu`, `Thắng`, `Tùng`, `Tuấn Anh`, `Đức`, `Long` *(tùy chỉnh được trong `/admin`)*.

### Cơ cấu 16 huy chương (ai cũng có huy chương)

| Hạng | Kết quả | Huy chương | Danh hiệu |
| :---: | :--- | :--- | :--- |
| 1 | Thắng Chung kết (`m16`) | 2 **Vàng** | Vô Địch FWB Open 2026 |
| 2 | Thua Chung kết (`m16`) | 2 **Bạc** | Á Quân |
| 3 | Thắng Tranh Hạng 3 (`m17`) | 2 **Đồng** | Hạng Ba |
| 4 | Thua Tranh Hạng 3 (`m17`) | 2 **Đồng** | Cặp Đôi Cống Hiến |
| 5 | Thắng Tranh Hạng 5–6 (`m14`) | 2 **Đồng** | Vô Địch Cúp Phong Cách (Hạng 5) |
| 6 | Thua Tranh Hạng 5–6 (`m14`) | 2 **Đồng** | Cặp Đôi Bền Bỉ (Hạng 6) |
| 7 | Thắng Tranh Hạng 7–8 (`m15`) | 2 **Đồng** | Cặp Đôi Nhiệt Huyết (Hạng 7) |
| 8 | Thua Tranh Hạng 7–8 (`m15`) | 2 **Đồng** | Cặp Đôi Đốt Calo (Hạng 8) |

---

## 4. Công nghệ sử dụng

| Nhóm | Công nghệ |
| :--- | :--- |
| **Frontend** | React 19, TypeScript 5.7, Vite 6, Tailwind CSS v4, React Router 7, Lucide Icons |
| **UI & Motion** | GSAP 3.15 (`@gsap/react`, `Flip`, `MotionPathPlugin`), WebGL2 Liquid Glass (`bilalgursen/liquid-glass` + `@ui-sdk/core` / `@ui-sdk/react`), `canvas-confetti` |
| **Audio & Media** | Web Audio API (fanfare tổng hợp), HTML5 Canvas (xuất PNG 1080×1920), Vibration API |
| **Realtime & Hosting** | Firebase Realtime Database v11 (`asia-southeast1`), Vercel, `@vercel/analytics` |
| **Testing** | Vitest 3 |

---

## 5. Cấu trúc thư mục

```text
FWB Open 2026/
├── public/
│   ├── logo-fwb.png               # Logo tròn giải đấu (fallback badge FWB nếu thiếu)
│   ├── players/                   # Ảnh gốc VĐV (avatar nhỏ & Story Card)
│   └── players-cutout/            # Ảnh PNG tách nền (Popup Vinh Danh & Story Card 3D)
├── src/
│   ├── components/                # UI tái sử dụng, LiveCourt3DStage, LiveCourtRadarStage,
│   │   └── liquid-glass/          # MatchWinnerPopup, BracketVertical, StoryCardModal, Glass controls
│   ├── context/                   # TournamentContext (Firebase / Demo Mode sync)
│   ├── lib/                       # Pure logic: badminton, tournament, celebration, celebrationAudio,
│   │   └── __tests__/             # courtActions, device, playerPhotos, seed, stats, storyCard, time
│   ├── pages/                     # LivePage, BracketPage, RefereePage, RulesPage, AdminPage
│   └── types/                     # TypeScript domain types
├── database.rules.json            # Firebase Realtime Database security rules
├── vercel.json                    # Cấu hình SPA rewrite trên Vercel
├── .env.example                   # Mẫu biến môi trường
└── package.json
```

---

## 6. Cài đặt & Chạy Local

**Yêu cầu:** Node.js ≥ 18, npm.

```bash
git clone https://github.com/tquang39/fwb-open-2026.git
cd fwb-open-2026
npm install
npm run dev
```

- Không cần tạo `.env` nếu chỉ muốn trải nghiệm nhanh — ứng dụng tự động bật **Local Demo Mode**.
- Để đồng bộ thời gian thực qua **Firebase Realtime Database**, sao chép `.env.example` thành `.env` và điền đủ 7 biến:

```bash
cp .env.example .env
```

| Biến môi trường | Mô tả |
| :--- | :--- |
| `VITE_FIREBASE_API_KEY` | Web API Key của Firebase project |
| `VITE_FIREBASE_AUTH_DOMAIN` | Auth domain (`<project>.firebaseapp.com`) |
| `VITE_FIREBASE_DATABASE_URL` | URL Realtime Database (`asia-southeast1`) |
| `VITE_FIREBASE_PROJECT_ID` | ID project Firebase |
| `VITE_FIREBASE_STORAGE_BUCKET` | Storage bucket Firebase |
| `VITE_FIREBASE_APP_ID` | Web App ID Firebase |
| `VITE_ADMIN_PIN` | Mã PIN mở trang `/admin` (mặc định `202699`) |

*(Lưu ý: Tên file ảnh phân biệt chữ hoa/thường khi deploy lên Linux/Vercel — luôn giữ đúng đường dẫn khai báo trong `src/lib/playerPhotos.ts`.)*

---

## 7. Scripts & Kiểm thử

| Lệnh | Chức năng |
| :--- | :--- |
| `npm run dev` | Chạy Vite dev server tại local |
| `npm test` | Chạy toàn bộ unit tests bằng Vitest (`vitest run`) |
| `npm run build` | Kiểm tra TypeScript (`tsc -b`) và build production (`vite build`) |
| `npm run preview` | Xem thử bản build production tại local |

---

## 8. Triển khai & Bảo mật sau giải

### Firebase Realtime Database Rules
1. Tạo Realtime Database tại region `asia-southeast1`.
2. Dán nội dung [`database.rules.json`](./database.rules.json) vào tab **Rules** trên Firebase Console trước giờ thi đấu.
3. **Quan trọng sau giải:** Sau khi kết thúc giải ngày `20.12.2026`, đổi `".write": false` trên Firebase Console để khóa dữ liệu lưu kỷ niệm.

### Vercel
- File [`vercel.json`](./vercel.json) đã cấu hình SPA rewrite cho toàn bộ route (bao gồm `/admin` và `/referee`).
- Push lên GitHub hoặc chạy `vercel deploy --prod`, khai báo đủ 7 biến môi trường trong Vercel Project Settings.
- Trước giờ vào sân, nên mở thử link production bằng **Tab Ẩn Danh** để chắc chắn không vướng màn hình `Vercel Authentication`.

---

## 9. Tác giả

- **Quang Tùng** ([`@tquang39`](https://github.com/tquang39)) — Chủ giải & Phát triển ứng dụng

> Dự án nội bộ, phi thương mại được xây dựng riêng cho giải **FWB OPEN 2026 — Friends With Badminton**.

---

## 10. Giấy phép (License)

Dự án được phát hành theo giấy phép **MIT** — xem chi tiết tại file [`LICENSE`](./LICENSE).
