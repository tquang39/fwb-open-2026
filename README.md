# FWB OPEN 2026 — Friends With Badminton

> **Đập nhau cuối năm** · Chủ Nhật, `20.12.2026` · **2 sân (`Sân 7` & `Sân 8`)** · 2 tiếng · **14 VĐV (7 cặp Đôi Nam Nữ)** · **15 trận / 8 lượt** · **14 huy chương** (2 Vàng · 2 Bạc · 10 Đồng).

**Web App quản lý giải cầu lông mini nội bộ thời gian thực (Mobile-First)** — không bắt người chơi đăng nhập, đồng bộ tỉ số, trạng thái gọi trọng tài và popup vinh danh tức thì trên mọi điện thoại ngoài sân.

- **Link sử dụng trực tiếp:** https://fwb-open-2026.vercel.app

> **Lưu ý phạm vi sử dụng:** Ứng dụng hiện được xây dựng riêng cho **nhu cầu nội bộ** của giải **FWB OPEN 2026**, vì vậy **chưa hỗ trợ tính năng chỉnh sửa trực tiếp cặp đấu, đổi tên VĐV hay tải/thay ảnh thi đấu trên giao diện web** *(trên `/admin` hiện chỉ hỗ trợ bốc thăm chia lại Bảng A/B từ danh sách 7 cặp cố định và chọn tổ trọng tài)*. Nếu cần tùy biến cho giải khác hoặc thay đổi danh sách/ảnh, vui lòng cập nhật trực tiếp trong `src/lib/seed.ts`, `src/lib/playerPhotos.ts`, `public/players/` và `public/players-cutout/`.

---

## Tính năng chính

### 1. Tab `Sân Live` (Trang chủ)
- **Sân cầu 3D phối cảnh (`LiveCourt3DStage`):** Mô phỏng sân cầu isometric với quỹ đạo cầu bay GSAP `MotionPathPlugin`, ô giao cầu BWF đang phát sáng, hiệu ứng nháy điểm & chuỗi thắng (`Streak`), kèm bảng tỉ số kính mờ đồng bộ đổi bên sân.
- **Banner `Chờ trọng tài`:** Tự động nháy khi Sân 7 hoặc Sân 8 chuyển sang trạng thái bàn giao (`HANDOFF`), nhấn mạnh nếu đến lượt bạn.
- **Cá nhân hóa lần đầu mở web (`PlayerIdentityModal` & thẻ *"Của tôi"*):** Chọn tên 1 lần để ghim nhắc lịch đánh & lượt làm trọng tài (lưu `localStorage`); có nút tắt nhanh cho 2 máy trọng tài (`referee_kiosk`).
- **Timeline 8 lượt & Ma trận vòng bảng:** Chuyển lượt mượt bằng `GlassTabs` + GSAP `Flip`, phía dưới là bảng **ma trận lịch thi đấu vòng bảng (`GroupScheduleMatrix`)** cập nhật trực tiếp theo kết quả.

### 2. Tab `Bảng & Nhánh`
- **BXH Bảng A (4 cặp) & Bảng B (3 cặp):** Tính tự động hoàn toàn bằng pure functions từ dữ liệu trận (`Thắng` → `Hiệu số` → `Tổng điểm ghi` → `Đối đầu trực tiếp`).
- **Sơ đồ nhánh đấu (`BracketVertical`):** Thích ứng dọc trên điện thoại (không cần cuộn ngang) & ngang trên tablet/desktop cho cả **Nhánh Vô Địch (Top 1–4)** và **Nhánh Phân Hạng (Hạng 5–6–7)**, tự điền tên cặp ngay khi có kết quả.
- **Bục trao giải & Thông báo cuối giải:** Tự nổi lên kèm pháo giấy (`canvas-confetti`) khi giải khép lại, tích hợp nút mở xuất ảnh kỷ niệm 9:16.

### 3. Tab `Trọng tài` (2 máy cố định ngoài sân)
- **Khóa thiết bị 1–1 theo sân (`runTransaction`):**
  - **Sân 7:** mã mặc định `4108` · **Sân 8:** mã mặc định `7295` *(đổi được trên `/admin`)*.
  - `1 sân = tối đa 1 máy`, `1 máy = chỉ giữ 1 sân`. Không dùng `onDisconnect()` để tránh rớt khóa khi mất mạng 4G thoáng qua; tự lưu nháp vào `localStorage` và đồng bộ lại khi có mạng.
- **Vòng lặp 3 trạng thái:** `HANDOFF` (bàn giao, gọi đúng trọng tài) → `IN_PROGRESS` (chấm điểm `+1`, `Undo`, đổi bên, `Wake Lock` giữ sáng màn hình, nhắc đổi sân / deuce / Match point) → `WAITING` (chờ kết quả sân kia / tự động **đẩy lịch thông minh Lượt 5 Sân 8** khi đủ điều kiện).
- **Trợ lý giao cầu đánh đôi chuẩn BWF:** Replay từ `pointHistory` để hiển thị chính xác người giao và ô `Phải (Chẵn)` / `Trái (Lẻ)`, kèm nút sửa vị trí tay khi bấm nhầm.

### 4. Popup Vinh Danh Real-time (`MatchWinnerPopup`)
- Mỗi khi một trận chuyển sang `finished`, toàn bộ điện thoại của VĐV & khán giả bật **Popup Pop-Out Cutout + WebGL2 Liquid Glass** (tự xếp hàng đợi nếu 2 sân xong cùng lúc; **tắt hoàn toàn** trên 2 máy trọng tài, `referee_kiosk` và `/admin`).
- Kèm **âm thanh Web Audio API** (3 cấp độ fanfare: thường, bán kết/tranh hạng, chung kết), **rung haptic** trên Android (bù hiệu ứng micro-shake GSAP trên iPhone Safari), pháo giấy và thanh đếm ngược **tự đóng sau 6 giây**.
- Có nút **Bật/Tắt loa** gọn trên thanh header (lưu `localStorage`).

### 5. Xuất ảnh kỷ niệm 9:16 (`1080 × 1920`)
- 3 mẫu xuất PNG chuẩn Story Facebook / Instagram (hỗ trợ tải về & Web Share API):
  1. **Bục giải (3D Cutout):** Top 1–3 tách nền đứng trực tiếp trên bục kim loại 3D + Hạng 4–7 dạng thẻ kính mờ.
  2. **Cặp đôi (Hero Duo):** 2 VĐV tách nền cỡ lớn, chữ watermark phía sau lưng, biển kim loại 3D & 3 ô thống kê kính mờ.
  3. **Cá nhân (Depth Layer):** Chân dung tách nền nổi trước lớp chữ tên & hạng kim loại khổng lồ, kèm pill đồng đội & thống kê trọng tài.
- Dùng ảnh tách nền trong `public/players-cutout/` (tự fallback sang huy hiệu kính ánh vàng đồng cho VĐV chưa có ảnh).

### 6. Trang Ban Tổ Chức (`/admin`)
- Truy cập trực tiếp qua URL **`/admin`** hoặc **chạm 5 lần vào logo FWB** ở góc trên bên trái.
- Khóa bằng mã PIN `VITE_ADMIN_PIN` (mặc định `202699`).
- Tính năng: **Bốc thăm chia lại Bảng A/B**, tích chọn **tổ trọng tài cố định**, đổi giờ bắt đầu & mã sân, **Gỡ khóa máy (`Force Unlock`)**, bỏ qua chờ, sửa/chốt nhanh từng trận, chốt thứ hạng vòng bảng thủ công khi hòa sạch chỉ số, **Thử Popup Vinh Danh & Âm thanh**, và **Đặt lại toàn bộ giải về `0–0`** (xác nhận 2 bước).

---

## Thể thức, Luật điểm & Cơ cấu 14 huy chương

### Danh sách 7 cặp Đôi Nam Nữ (14 VĐV)
- **Bảng A (4 cặp):** `A1` Vân – Hiếu · `A2` Oanh – Thắng · `A3` Ngân – Tùng · `A4` Thương – Tuấn Anh
- **Bảng B (3 cặp):** `B1` Hoài – Đức · `B2` Bình – Lưu · `B3` Huyền – Long

### Luật tính điểm & Trọng tài
- **Toàn bộ 15 trận:** Đánh **1 set chạm 21**, thắng cách 2 điểm, **không giới hạn điểm trần** *(đổi sân khi chạm 11)*.
- **Tổ trọng tài cố định mặc định (6 VĐV):** `Hiếu`, `Thắng`, `Tùng`, `Đức`, `Lưu`, `Long` *(có thể chỉnh lại trong `/admin`)*.

### Cơ cấu 14 huy chương (ai cũng có huy chương)

| Hạng | Kết quả | Huy chương | Danh hiệu |
| :---: | :--- | :--- | :--- |
| 1 | Thắng Chung kết (`m14`) | 2 **Vàng** | Vô Địch FWB Open 2026 |
| 2 | Thua Chung kết (`m14`) | 2 **Bạc** | Á Quân |
| 3 | Thắng Tranh Hạng 3 (`m15`) | 2 **Đồng** | Hạng Ba |
| 4 | Thua Tranh Hạng 3 (`m15`) | 2 **Đồng** | Cặp Đôi Cống Hiến |
| 5 | Thắng Tranh Hạng 5 (`m13`) | 2 **Đồng** | Vô Địch Cúp Phong Cách (Hạng 5) |
| 6 | Thua Tranh Hạng 5 (`m13`) | 2 **Đồng** | Cặp Đôi Bền Bỉ (Hạng 6) |
| 7 | Thua Trận Phân Hạng (`m12`) | 2 **Đồng** | Cặp Đôi Đốt Calo (Hạng 7) |

---

## Tech Stack & Cấu trúc thư mục

- **Frontend:** React 19, TypeScript, Vite 6, Tailwind CSS v4, Lucide Icons, `@vercel/analytics`
- **Motion & UI Effects:** GSAP 3.15 (`@gsap/react`, `Flip`, `MotionPathPlugin`), WebGL2 Liquid Glass controls (`bilalgursen/liquid-glass` + `@ui-sdk/core` / `@ui-sdk/react`), `canvas-confetti`
- **Realtime Database:** Firebase Realtime Database v11 (region `asia-southeast1`)
- **Testing & Deploy:** Vitest, Vercel

```text
public/
├── logo-fwb.png           # Logo tròn giải đấu (fallback badge FWB nếu thiếu)
├── players/               # Ảnh gốc VĐV (dùng cho avatar nhỏ & Story Card)
└── players-cutout/        # Ảnh PNG tách nền (dùng cho Popup Vinh Danh & Story Card 3D)
src/
├── components/            # UI tái sử dụng, sân 3D, bracket, popup, liquid-glass/
├── context/               # TournamentContext (đồng bộ Firebase / Demo Mode)
├── lib/                   # Logic thuần: badminton, tournament, celebration, audio, storyCard, seed, stats
│   └── __tests__/         # Unit tests (Vitest)
├── pages/                 # LivePage, BracketPage, RefereePage, RulesPage, AdminPage
└── types/                 # Định nghĩa kiểu dữ liệu TypeScript
```

---

## Cài đặt & Chạy Local

```bash
npm install
npm run dev
```

- **Local Demo Mode (không cần `.env`):** Khi chưa cấu hình biến môi trường Firebase, ứng dụng tự động lưu dữ liệu và đồng bộ nhiều tab qua `localStorage` + `BroadcastChannel`.
- **Chế độ Firebase Realtime thật:** Sao chép `.env.example` thành `.env` và điền đủ 7 biến:

```bash
cp .env.example .env
```

```env
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_DATABASE_URL=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_APP_ID=
VITE_ADMIN_PIN=202699
```

*(Ảnh VĐV phân biệt chữ hoa/thường khi deploy lên Linux/Vercel — giữ đúng đường dẫn khai báo trong `src/lib/playerPhotos.ts`.)*

---

## Kiểm thử & Build

```bash
npm test          # chạy Vitest (vitest run)
npm run build     # kiểm tra TypeScript (tsc -b) & build production (vite build)
```

---

## Triển khai Firebase & Vercel

### Firebase Realtime Database Rules
1. Tạo Realtime Database tại region `asia-southeast1`.
2. Áp dụng nội dung [`database.rules.json`](./database.rules.json) vào tab **Rules** trên Firebase Console trước giờ thi đấu.
3. **Quan trọng sau giải:** Sau khi kết thúc giải ngày `20.12.2026`, đổi `".write": false` trên Firebase Console để khóa dữ liệu lưu kỷ niệm.

### Vercel
- File [`vercel.json`](./vercel.json) đã cấu hình SPA rewrite cho toàn bộ route (bao gồm `/admin` và `/referee`).
- Push lên GitHub hoặc chạy `vercel deploy --prod`, khai báo đủ 7 biến môi trường trong Vercel Project Settings.
- Trước giờ vào sân, nên mở link production bằng **Tab Ẩn Danh** để chắc chắn không vướng màn hình đăng nhập `Vercel Authentication`.
