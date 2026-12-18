# FWB OPEN 2026 — Friends With Badminton

> **Đập nhau cuối năm** · Chủ Nhật, `20.12.2026` · 2 sân · 2 tiếng · 12 người chơi (6 cặp Đôi Nam Nữ).

## Cài đặt & Chạy Local

```bash
npm install
npm run dev
```

- Khi chưa cấu hình `.env`, ứng dụng tự chạy ở **Local Demo Mode** (lưu dữ liệu và đồng bộ nhiều tab qua `localStorage` + `BroadcastChannel`) để test nhanh toàn bộ luồng.
- Để bật đồng bộ **Firebase Realtime Database** thật, sao chép `.env.example` thành `.env` và điền thông số project Firebase (region `asia-southeast1`):

```bash
cp .env.example .env
```

## Logo Giải Đấu

Đặt file ảnh logo tròn vào đường dẫn `public/logo-fwb.png`. Nếu chưa có file, ứng dụng tự hiển thị badge tròn `FWB` nền Navy `#0B1F3A` viền Vàng `#D4AF37`.

## Cấu hình Firebase Realtime Database Rules

1. Tạo Realtime Database ở region `asia-southeast1`.
2. Dán nội dung file [`database.rules.json`](./database.rules.json) vào tab **Rules** trên Firebase Console trong ngày thi đấu.
3. **Quan trọng sau giải:** Sau khi kết thúc giải ngày `20.12.2026`, nhớ chỉnh `".write": false` trên Firebase Console để khóa dữ liệu lưu kỷ niệm.

## Kiểm thử

```bash
npx vitest run
npm run build
```

## Deploy lên Vercel

File [`vercel.json`](./vercel.json) đã cấu hình SPA rewrite cho `/admin`. Chỉ cần push lên GitHub hoặc chạy `vercel --prod`, thêm đủ 7 biến môi trường từ `.env.example` trong Vercel Project Settings.
