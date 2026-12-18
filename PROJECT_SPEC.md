# FWB OPEN 2026 — Web App Specification

> **Mục tiêu:** Dựng hoàn chỉnh một **Mobile-First Web App** quản lý giải cầu lông mini nội bộ chạy trực tiếp vào **Chủ Nhật 20.12.2026** (2 sân, 2 tiếng, 12 người / 6 cặp đôi nam nữ). Không bắt người chơi đăng nhập; đồng bộ điểm số & trạng thái gọi trọng tài **real-time**; giao diện dùng bằng một tay ngoài sân.

---

## 1. Nhận diện thương hiệu & UI/UX

- **Dòng phụ trên cùng:** `FRIENDS WITH BADMINTON`
- **Tiêu đề chính:** `FWB OPEN 2026`
- **Slogan:** `Đập nhau cuối năm`
- **Ngày thi đấu:** `Chủ Nhật, 20.12.2026` (2 sân · 2 tiếng · 12 người chơi)
- **Bảng màu:** Minimalist thể thao, tương phản cao để nhìn rõ dưới đèn sân cầu
  - Nền chính / header: Xanh navy đậm (`#0B1F3A` / `#102A4C`) hoặc nền sáng sạch với điểm nhấn navy
  - Chữ chính / card: Trắng (`#FFFFFF`) & xám slate
  - Điểm nhấn vô địch / huy chương: Vàng đồng (`#D4AF37`)
  - Trạng thái `LIVE`: Xanh lá (`#22C55E`) · Trạng thái `Đang gọi trọng tài (HANDOFF)`: Vàng cam (`#F59E0B`)
- **Logo:** Đặt file `public/logo-fwb.png` (logo tròn 2 con mèo đã thiết kế) làm favicon, ảnh đại diện đầu trang và khung vinh danh cuối giải. Nếu chưa có file, hiển thị fallback badge tròn chữ `FWB`.
- **Responsive:** Ưu tiên màn hình điện thoại (`360px–430px`), thanh điều hướng cố định **4 tab ở đáy** (`Sân Live`, `Bảng & Nhánh`, `Trọng tài`, `Luật & Giải`) + 1 route ẩn `/admin` (không gắn trên thanh tab chính, vào trực tiếp bằng URL hoặc chạm 5 lần vào logo/footer).

---

## 2. Tech Stack & Triển khai

- **Frontend:** React (Vite) + Tailwind CSS + Lucide Icons + `canvas-confetti` (bắn pháo giấy bục trao giải).
- **Realtime Database:** **Firebase Realtime Database** (gói Spark miễn phí, region `asia-southeast1`).
- **Deploy:** **Vercel** (tự động build từ GitHub).
- **Biến môi trường (`.env` / Vercel Env Vars):**
  ```env
  VITE_FIREBASE_API_KEY=...
  VITE_FIREBASE_AUTH_DOMAIN=...
  VITE_FIREBASE_DATABASE_URL=...
  VITE_FIREBASE_PROJECT_ID=...
  VITE_FIREBASE_STORAGE_BUCKET=...
  VITE_FIREBASE_APP_ID=...
  VITE_ADMIN_PIN=202699
  ```
- **Chống rớt mạng 4G ngoài sân:** Lưu tạm state đang chấm + `deviceId` (UUID) vào `localStorage`, đồng bộ lên Firebase ngay khi có mạng. **Không dùng `onDisconnect()`** để tự nhả khóa trọng tài.
- **Bảo mật (phạm vi giải mini 1 ngày):** Tạo kèm file `database.rules.json` tối giản để dán lên Firebase Console trong ngày thi đấu (nhắc chủ giải khóa/tắt quyền ghi sau khi kết thúc giải). Kiểm tra mã sân & Admin PIN đơn giản ở phía client/DB cho kịp tiến độ.

---

## 3. Thể thức thi đấu, Luật tính điểm & Huy chương

### 3.1. Cơ cấu (Chỉ đánh Đôi Nam Nữ — 11 trận)
- **6 cặp chia 2 bảng (3 cặp/bảng):**
  - **Bảng A:** `A1` Trần Vân – Hiếu · `A2` Oanh Lê – Thắng Nguyễn · `A3` Ngânn – Quang Tùng
  - **Bảng B:** `B1` Quế Hoài – Đặng Hoàng Đức · `B2` Bình – Phạm Đức Lưu · `B3` Đỗ Huyền – Long Nguyễn
- **Vòng bảng (6 trận):** Đánh vòng tròn 1 lượt (mỗi bảng 3 trận; mỗi cặp đánh 2 trận).
- **Vòng Knock-out & Phân hạng (5 trận — không ai bị loại sớm):**
  - `m7` (**BK1** – Sân 1): `Nhất A` vs `Nhì B`
  - `m8` (**BK2** – Sân 2): `Nhất B` vs `Nhì A`
  - `m9` (**Tranh Hạng 5–6 / Cúp Phong Cách** – Sân 1, Lượt 5): `Hạng 3 A` vs `Hạng 3 B` *(Sân 2 nghỉ lượt 5 để 4 cặp Bán kết hồi sức 15 phút & cổ vũ)*
  - `m10` (**Chung kết** – Sân 1, Lượt 6): `Thắng BK1` vs `Thắng BK2`
  - `m11` (**Tranh Hạng 3** – Sân 2, Lượt 6): `Thua BK1` vs `Thua BK2`
- **Tổng số trận/cặp:** 4 cặp vào Bán kết đánh **4 trận**; 2 cặp Hạng 3 vòng bảng đánh **3 trận**.

### 3.2. Luật điểm & Xếp hạng
- **Vòng bảng (`m1`–`m6`), Bán kết (`m7`–`m8`), Tranh 5–6 (`m9`):** `1 set chạm 21` (cách 2, **tối đa 23**; chạm 11 đổi sân).
- **Chung kết (`m10`) & Tranh Hạng 3 (`m11`):** `BO3 chạm 15` (cách 2, **tối đa 17**; đổi sân giữa các set và khi chạm 8 ở set 3).
- **Chế độ chữa cháy (`lateMode` trên `/admin`):** Khi bật `true` (nếu tới mốc `01:28` bị trễ giờ), `m10` và `m11` tự động hạ từ `BO3 chạm 15` xuống **`1 set chạm 21` (tối đa 25)** *(chỉ áp dụng nếu trận chưa kết thúc)*.
- **Thứ tự xếp hạng vòng bảng:**
  1. Số trận thắng (`Wins`)
  2. Hiệu số điểm cầu (`Tổng điểm ghi − Tổng điểm thua`)
  3. Tổng điểm ghi được (`Points For`)
  4. Kết quả đối đầu trực tiếp *(nếu 3 đội bằng sạch mọi chỉ số, dùng nút chốt thứ hạng tay trên `/admin`)*

### 3.3. Cơ cấu 12 huy chương (Phương án 3 — 2 Vàng · 2 Bạc · 8 Đồng)
| Hạng | Kết quả | Huy chương | Danh hiệu |
| :--- | :--- | :--- | :--- |
| 1 | Thắng Chung kết (`m10`) | 2 **Vàng** | Vô Địch FWB Open 2026 |
| 2 | Thua Chung kết (`m10`) | 2 **Bạc** | Á Quân |
| 3 | Thắng Tranh Hạng 3 (`m11`) | 2 **Đồng** | Hạng Ba |
| 4 | Thua Tranh Hạng 3 (`m11`) | 2 **Đồng** | Cặp Đôi Cống Hiến |
| 5 | Thắng Tranh 5–6 (`m9`) | 2 **Đồng** | Vô Địch Cúp Phong Cách |
| 6 | Thua Tranh 5–6 (`m9`) | 2 **Đồng** | Cặp Đôi Đốt Calo |

---

## 4. Lịch thi đấu & Cơ chế bàn giao 2 máy chính (Cốt lõi)

### 4.1. Luồng phân quyền theo Sân (2 điện thoại cố định)
- Sử dụng **2 mã sân riêng** (không dùng 11 mã trận lẻ):
  - **Sân 1 (`court = 1`):** mã mặc định `4108`
  - **Sân 2 (`court = 2`):** mã mặc định `7295`
  *(Cả 2 mã đều sửa được trên `/admin`.)*
- **Khóa thiết bị 1-1 (`runTransaction`):**
  - `1 sân = tối đa 1 activeDeviceId` (chạy song song tối đa 2 trọng tài trên toàn giải).
  - `1 thiết bị = chỉ giữ tối đa 1 sân` (nếu máy đang giữ Sân 1 thì chặn nhập mã Sân 2).
  - F5 / tắt mở lại tab / mất mạng thoáng qua trên chính máy đó vẫn trùng `deviceId` nên **tự vào tiếp được**.
  - Có nút **`Nhả quyền máy`** trên màn hình trọng tài + nút **`Gỡ khóa (Force Unlock)`** trên `/admin` để đổi sang máy dự phòng khi hết pin.
  - Người thứ 2 trở đi nhập mã hoặc bấm vào trận sẽ chỉ thấy **chế độ xem live (read-only)**.

### 4.2. Vòng lặp 3 trạng thái trên máy trọng tài
1. **`HANDOFF` (Bàn giao trước trận):**
   - Hiện chữ cực to tên **Trọng tài chính (cầm máy)**, **Trọng tài phụ (bắt vạch)**, và **2 cặp đấu (đủ tên 4 người)**.
   - Có nút **đổi vai nhanh** giữa Trọng tài chính và Trọng tài phụ nếu 2 người trong cặp muốn nhường nhau cầm máy.
   - Bấm **`[Tên trọng tài] đã nhận máy — Bắt đầu trận`** → chuyển sang chọn đội giao cầu đầu tiên (vị trí `0–0`) rồi vào chấm điểm.
   - Đồng thời trên tab `Sân Live` của mọi người **bật banner nháy nhẹ**: *"Đang gọi [Tên] ra nhận máy Sân X"*.
2. **`IN_PROGRESS` (Màn hình chấm điểm):**
   - Chia đôi trái/phải theo đúng vị trí đứng 2 đội trên sân — chạm vùng rộng để **`+1`**.
   - Nút **`Hoàn tác (Undo)`**, **`Đổi bên sân`**, **`? Luật bỏ túi`** (bottom sheet 5 dòng: vạch biên, chạm lưới, cầu chạm trần đánh lại, đổi sân, chế độ chữa cháy), và **`Kết thúc trận`**.
   - Bật **Screen Wake Lock API** để màn hình không tự tắt giữa pha cầu.
   - **Trợ lý giao cầu đánh đôi chính xác theo luật BWF:**
     - Đầu trận (hoặc đầu mỗi set): chọn đội giao trước (`firstServerTeam`), người giao đầu (`firstServerIdx`: 0/1) và người đỡ đầu (`firstReceiverIdx`: 0/1) — mặc định cả hai đứng ở ô **Phải (Chẵn)** lúc `0–0`.
     - Khi replay từ `pointHistory`:
       - Đội **đang giao** thắng pha cầu → cộng 1 điểm, **giữ quyền giao**, **2 người của đội giao đổi vị trí Trái/Phải** (người đó tiếp tục giao từ ô bên kia).
       - Đội **đỡ giao** thắng pha cầu → cộng 1 điểm, **giành quyền giao**, **không ai đổi vị trí**; người bên đội mới giành giao đang đứng ở ô khớp với tính chẵn/lẻ điểm số mới (`chẵn = Phải`, `lẻ = Trái`) sẽ là người giao.
     - Hiển thị rõ: icon quả cầu cạnh đội giao + tên người giao + ô `Phải (Chẵn)` / `Trái (Lẻ)`. Kèm 1 nút nhỏ **`Sửa vị trí tay`** phòng trường hợp trọng tài bấm nhầm.
   - **Nhắc khoảnh khắc tự động:** Banner đổi sân (điểm `11` ở set 21, điểm `8` ở set 3 BO3-15), nhắc deuce/cap (`20–20` tối đa `23`; `14–14` tối đa `17`), nhãn `Set point` / `Match point`, gợi ý câu hô điểm (ví dụ `"15–14"`).
3. **`WAITING` (Chờ sân kia / nghỉ lượt):**
   - Tự hiện thông báo khi **Sân 1 xong Lượt 3 trước Sân 2** (chờ đủ kết quả 2 bảng để xếp `BK1`, `BK2`), khi **BK1 xong trước BK2** (chờ cả 2 BK xong mới gọi trận `5–6`), và trên **máy Sân 2 trong Lượt 5** (nghỉ lượt 5, chờ kết thúc `m9`).
   - Có nút **`Admin bỏ qua chờ`** (hoặc tự mở khi điều kiện đủ). Ngay giây trận khóa cuối cùng kết thúc, **cả 2 máy tự động chuyển sang `HANDOFF`** kèm tên đội và trọng tài mới.

### 4.3. Lịch trình & Thứ tự chuyền máy (tính theo offset từ `startTime`)
Mặc định `startTime = "08:00"` (chỉnh được 1 ô trên `/admin` là toàn bộ giờ thật trên web tự cập nhật).

| Lượt | Offset | Sân 1 (`m1 → m3 → m5 → m7 → m9 → m10`) | Sân 2 (`m2 → m4 → m6 → m8 → m11`) |
| :--- | :--- | :--- | :--- |
| Check-in | `00:00–00:08` | Check-in, phổ biến luật & khởi động | — |
| **1** | `00:08–00:23` | `m1`: **A1 vs A2** · Tài: **Quang Tùng** *(phụ: Ngânn)* | `m2`: **B1 vs B2** · Tài: **Long Nguyễn** *(phụ: Đỗ Huyền)* |
| **2** | `00:23–00:38` | `m3`: **A2 vs A3** · Tài: **Hiếu** *(phụ: Trần Vân)* | `m4`: **B2 vs B3** · Tài: **Đặng Hoàng Đức** *(phụ: Quế Hoài)* |
| **3** | `00:38–00:53` | `m5`: **A1 vs A3** · Tài: **Thắng Nguyễn** *(phụ: Oanh Lê)* | `m6`: **B1 vs B3** · Tài: **Phạm Đức Lưu** *(phụ: Bình)* |
| Nghỉ | `00:53–00:57` | *Chốt BXH Bảng A & B* | — |
| **4 (BK)** | `00:57–01:13` | `m7`: **Nhất A vs Nhì B** · Tài: `Hạng 3 A` *(ưu tiên người ít cầm máy hơn)* | `m8`: **Nhất B vs Nhì A** · Tài: `Hạng 3 B` *(ưu tiên người ít cầm máy hơn)* |
| **5** | `01:13–01:28` | `m9`: **Hạng 3 A vs Hạng 3 B** · Tài: `Thua BK1` *(ngồi ghế bấm)* | *Nghỉ lượt 5 — Chờ kết quả `m9`* |
| **6** | `01:28–01:52` | `m10`: **Thắng BK1 vs Thắng BK2** · Tài: `Thắng 5–6` *(ưu tiên ít cầm máy)* | `m11`: **Thua BK1 vs Thua BK2** · Tài: `Thua 5–6` *(ưu tiên ít cầm máy)* |
| Trao giải | `01:52–02:00` | Trao 12 huy chương & chụp ảnh **FWB Open 2026** | — |

> **Quy tắc tự chọn `activeRefName` (tài chính) khi `HANDOFF`:** Hệ thống đếm `mainRefCount` thực tế của từng người từ trường `actualMainRef` của các trận đã `finished` → luôn gợi ý người trong cặp trọng tài có `mainRefCount` **nhỏ hơn** làm trọng tài chính (tự đảo tay công bằng giữa 2 người trong cặp).

---

## 5. Chi tiết 4 Tab chính + Trang `/admin`

1. **Tab `Sân Live` (Trang chủ)**
   - Banner nháy nếu Sân 1 hoặc Sân 2 đang ở trạng thái `HANDOFF` (gọi đúng tên trọng tài kế tiếp).
   - **Thẻ "Của tôi" (lưu tên người dùng vào `localStorage`, khỏi đăng nhập):** Chọn tên 1 lần → ghim ngay nhắc việc *"Trận sắp đánh của bạn"* và *"Lượt sắp làm trọng tài của bạn"*.
   - **2 card lớn Sân 1 & Sân 2:** Hiển thị trực tiếp tỉ số live, set hiện tại, chấm quả cầu giao bóng, tên cặp đang cầm còi. Chạm vào mở màn hình xem live (read-only).
   - **Timeline 6 lượt phía dưới:** Trận xong mờ đi kèm tỉ số; trận đang chờ hiện cặp đấu + giờ + tổ trọng tài dự kiến.

2. **Tab `Bảng & Nhánh`**
   - **Bảng A & Bảng B** (4 cột gọn): `Cặp` | `T–B` | `Hiệu số` | `Điểm +/-` + chú thích tiêu chí xét hạng.
   - **Nhánh Playoff xếp dọc** (tối ưu cho điện thoại): `BK1`, `BK2`, `Tranh 5–6 (Cúp Phong Cách)`, `Tranh 3–4`, `Chung kết` — tự điền tên cặp ngay khi có kết quả vòng trước.
   - **Bục trao giải (Podium):** Tự nổi lên đầu tab kèm pháo giấy khi `m10` và `m11` kết thúc, vinh danh trọn bộ **6 cặp / 12 huy chương** và danh hiệu phụ.

3. **Tab `Trọng tài`**
   - Chọn **Sân 1** hoặc **Sân 2**, nhập mã sân 4 số → kiểm tra khóa `activeDeviceId` → mở đúng trạng thái hiện tại (`HANDOFF` / `IN_PROGRESS` / `WAITING`).
   - Nếu không nhập mã hoặc sân đã có máy khác giữ → hiển thị trạng thái read-only rõ ràng.

4. **Tab `Luật & Giải`**
   - Tóm tắt thể thức, cơ cấu 12 huy chương, bảng xoay tua trọng tài 6 lượt và luật bỏ túi.
   - **Thống kê vui (tính tự động từ `pointHistory`):** *Trận nghẹt thở nhất* (nhiều lần hòa nhất / cách biệt sát nhất), *Chuỗi lên điểm dài nhất (Streak)*, *Cặp ghi nhiều điểm nhất toàn giải*.

5. **Route `/admin` (khóa bằng `VITE_ADMIN_PIN`)**
   - Sửa `startTime` (cập nhật toàn bộ giờ dự kiến), sửa mã `court 1` / `court 2`.
   - `Force Unlock` từng sân (gỡ `activeDeviceId` khi máy trọng tài hết pin) + tùy chọn **bỏ qua trạng thái `WAITING`**.
   - Sửa nhanh tỉ số / `Force Finish` / đổi trạng thái trận / hoán đổi cặp hoặc trọng tài nếu có người đến muộn.
   - **Nút gạt `Chế độ chữa cháy (lateMode)`** (hạ `m10`, `m11` về 1 set 21 max 25).
   - **Chốt thứ hạng vòng bảng thủ công** (override khi bằng sạch mọi chỉ số).
   - **`Reset dữ liệu giải về 0–0`** (có xác nhận 2 bước để test tối Thứ Bảy xong xóa sạch trước giờ vào sân).

---

## 6. Cấu trúc Dữ liệu Firebase Realtime Database (`seed.json`)

> Toàn bộ **bảng xếp hạng, slot Playoff, `mainRefCount`, thống kê vui** được tính bằng **pure functions ở client** từ một nguồn dữ liệu duy nhất (`/matches`), tránh lệch số giữa các máy.

```json
{
  "tournament": {
    "title": "FWB OPEN 2026",
    "subtitle": "FRIENDS WITH BADMINTON",
    "slogan": "Đập nhau cuối năm",
    "date": "2026-12-20",
    "startTime": "08:00",
    "lateMode": false,
    "manualGroupOrder": {
      "A": null,
      "B": null
    }
  },
  "courts": {
    "1": {
      "name": "Sân 1",
      "code": "4108",
      "activeDeviceId": null,
      "activeDeviceLabel": null,
      "currentMatchId": "m1",
      "screenState": "handoff",
      "activeRefName": "Quang Tùng",
      "assistantRefName": "Ngânn",
      "queue": ["m1", "m3", "m5", "m7", "m9", "m10"]
    },
    "2": {
      "name": "Sân 2",
      "code": "7295",
      "activeDeviceId": null,
      "activeDeviceLabel": null,
      "currentMatchId": "m2",
      "screenState": "handoff",
      "activeRefName": "Long Nguyễn",
      "assistantRefName": "Đỗ Huyền",
      "queue": ["m2", "m4", "m6", "m8", "m11"]
    }
  },
  "pairs": {
    "A1": { "id": "A1", "group": "A", "players": ["Trần Vân", "Hiếu"] },
    "A2": { "id": "A2", "group": "A", "players": ["Oanh Lê", "Thắng Nguyễn"] },
    "A3": { "id": "A3", "group": "A", "players": ["Ngânn", "Quang Tùng"] },
    "B1": { "id": "B1", "group": "B", "players": ["Quế Hoài", "Đặng Hoàng Đức"] },
    "B2": { "id": "B2", "group": "B", "players": ["Bình", "Phạm Đức Lưu"] },
    "B3": { "id": "B3", "group": "B", "players": ["Đỗ Huyền", "Long Nguyễn"] }
  },
  "matches": {
    "m1": {
      "id": "m1", "round": 1, "court": 1, "stage": "group_a", "label": "Bảng A · Trận 1",
      "offsetStartMin": 8, "offsetEndMin": 23,
      "pairASource": "A1", "pairBSource": "A2", "refPairSource": "A3",
      "defaultMainRef": "Quang Tùng", "defaultAssistantRef": "Ngânn",
      "actualMainRef": null, "actualAssistantRef": null,
      "bestOf": 1, "target": 21, "cap": 23, "switchAt": 11,
      "status": "upcoming", "courtFlipped": false,
      "sets": [{ "a": 0, "b": 0, "pointHistory": [], "initialServe": null }],
      "currentSetIndex": 0, "winnerSide": null
    },
    "m2": {
      "id": "m2", "round": 1, "court": 2, "stage": "group_b", "label": "Bảng B · Trận 1",
      "offsetStartMin": 8, "offsetEndMin": 23,
      "pairASource": "B1", "pairBSource": "B2", "refPairSource": "B3",
      "defaultMainRef": "Long Nguyễn", "defaultAssistantRef": "Đỗ Huyền",
      "actualMainRef": null, "actualAssistantRef": null,
      "bestOf": 1, "target": 21, "cap": 23, "switchAt": 11,
      "status": "upcoming", "courtFlipped": false,
      "sets": [{ "a": 0, "b": 0, "pointHistory": [], "initialServe": null }],
      "currentSetIndex": 0, "winnerSide": null
    },
    "m3": {
      "id": "m3", "round": 2, "court": 1, "stage": "group_a", "label": "Bảng A · Trận 2",
      "offsetStartMin": 23, "offsetEndMin": 38,
      "pairASource": "A2", "pairBSource": "A3", "refPairSource": "A1",
      "defaultMainRef": "Hiếu", "defaultAssistantRef": "Trần Vân",
      "actualMainRef": null, "actualAssistantRef": null,
      "bestOf": 1, "target": 21, "cap": 23, "switchAt": 11,
      "status": "upcoming", "courtFlipped": false,
      "sets": [{ "a": 0, "b": 0, "pointHistory": [], "initialServe": null }],
      "currentSetIndex": 0, "winnerSide": null
    },
    "m4": {
      "id": "m4", "round": 2, "court": 2, "stage": "group_b", "label": "Bảng B · Trận 2",
      "offsetStartMin": 23, "offsetEndMin": 38,
      "pairASource": "B2", "pairBSource": "B3", "refPairSource": "B1",
      "defaultMainRef": "Đặng Hoàng Đức", "defaultAssistantRef": "Quế Hoài",
      "actualMainRef": null, "actualAssistantRef": null,
      "bestOf": 1, "target": 21, "cap": 23, "switchAt": 11,
      "status": "upcoming", "courtFlipped": false,
      "sets": [{ "a": 0, "b": 0, "pointHistory": [], "initialServe": null }],
      "currentSetIndex": 0, "winnerSide": null
    },
    "m5": {
      "id": "m5", "round": 3, "court": 1, "stage": "group_a", "label": "Bảng A · Trận 3",
      "offsetStartMin": 38, "offsetEndMin": 53,
      "pairASource": "A1", "pairBSource": "A3", "refPairSource": "A2",
      "defaultMainRef": "Thắng Nguyễn", "defaultAssistantRef": "Oanh Lê",
      "actualMainRef": null, "actualAssistantRef": null,
      "bestOf": 1, "target": 21, "cap": 23, "switchAt": 11,
      "status": "upcoming", "courtFlipped": false,
      "sets": [{ "a": 0, "b": 0, "pointHistory": [], "initialServe": null }],
      "currentSetIndex": 0, "winnerSide": null
    },
    "m6": {
      "id": "m6", "round": 3, "court": 2, "stage": "group_b", "label": "Bảng B · Trận 3",
      "offsetStartMin": 38, "offsetEndMin": 53,
      "pairASource": "B1", "pairBSource": "B3", "refPairSource": "B2",
      "defaultMainRef": "Phạm Đức Lưu", "defaultAssistantRef": "Bình",
      "actualMainRef": null, "actualAssistantRef": null,
      "bestOf": 1, "target": 21, "cap": 23, "switchAt": 11,
      "status": "upcoming", "courtFlipped": false,
      "sets": [{ "a": 0, "b": 0, "pointHistory": [], "initialServe": null }],
      "currentSetIndex": 0, "winnerSide": null
    },
    "m7": {
      "id": "m7", "round": 4, "court": 1, "stage": "semi_1", "label": "Bán kết 1 (Nhất A vs Nhì B)",
      "offsetStartMin": 57, "offsetEndMin": 73,
      "pairASource": "rank:A:1", "pairBSource": "rank:B:2", "refPairSource": "rank:A:3",
      "dependsOn": ["m1", "m2", "m3", "m4", "m5", "m6"],
      "actualMainRef": null, "actualAssistantRef": null,
      "bestOf": 1, "target": 21, "cap": 23, "switchAt": 11,
      "status": "upcoming", "courtFlipped": false,
      "sets": [{ "a": 0, "b": 0, "pointHistory": [], "initialServe": null }],
      "currentSetIndex": 0, "winnerSide": null
    },
    "m8": {
      "id": "m8", "round": 4, "court": 2, "stage": "semi_2", "label": "Bán kết 2 (Nhất B vs Nhì A)",
      "offsetStartMin": 57, "offsetEndMin": 73,
      "pairASource": "rank:B:1", "pairBSource": "rank:A:2", "refPairSource": "rank:B:3",
      "dependsOn": ["m1", "m2", "m3", "m4", "m5", "m6"],
      "actualMainRef": null, "actualAssistantRef": null,
      "bestOf": 1, "target": 21, "cap": 23, "switchAt": 11,
      "status": "upcoming", "courtFlipped": false,
      "sets": [{ "a": 0, "b": 0, "pointHistory": [], "initialServe": null }],
      "currentSetIndex": 0, "winnerSide": null
    },
    "m9": {
      "id": "m9", "round": 5, "court": 1, "stage": "placement_56", "label": "Tranh Hạng 5–6 (Cúp Phong Cách)",
      "offsetStartMin": 73, "offsetEndMin": 88,
      "pairASource": "rank:A:3", "pairBSource": "rank:B:3", "refPairSource": "loser:m7",
      "dependsOn": ["m7", "m8"],
      "actualMainRef": null, "actualAssistantRef": null,
      "bestOf": 1, "target": 21, "cap": 23, "switchAt": 11,
      "status": "upcoming", "courtFlipped": false,
      "sets": [{ "a": 0, "b": 0, "pointHistory": [], "initialServe": null }],
      "currentSetIndex": 0, "winnerSide": null
    },
    "m10": {
      "id": "m10", "round": 6, "court": 1, "stage": "final", "label": "Chung kết FWB Open 2026",
      "offsetStartMin": 88, "offsetEndMin": 112,
      "pairASource": "winner:m7", "pairBSource": "winner:m8", "refPairSource": "winner:m9",
      "dependsOn": ["m7", "m8", "m9"],
      "actualMainRef": null, "actualAssistantRef": null,
      "bestOf": 3, "target": 15, "cap": 17, "switchAt": 8,
      "status": "upcoming", "courtFlipped": false,
      "sets": [{ "a": 0, "b": 0, "pointHistory": [], "initialServe": null }],
      "currentSetIndex": 0, "winnerSide": null
    },
    "m11": {
      "id": "m11", "round": 6, "court": 2, "stage": "placement_34", "label": "Tranh Hạng 3–4",
      "offsetStartMin": 88, "offsetEndMin": 112,
      "pairASource": "loser:m7", "pairBSource": "loser:m8", "refPairSource": "loser:m9",
      "dependsOn": ["m7", "m8", "m9"],
      "actualMainRef": null, "actualAssistantRef": null,
      "bestOf": 3, "target": 15, "cap": 17, "switchAt": 8,
      "status": "upcoming", "courtFlipped": false,
      "sets": [{ "a": 0, "b": 0, "pointHistory": [], "initialServe": null }],
      "currentSetIndex": 0, "winnerSide": null
    }
  }
}
```

---

## 7. Cấu trúc thư mục gợi ý & Hàm thuần (`src/lib/`)

```text
src/
├── lib/
│   ├── firebase.ts           # Khởi tạo app + db từ import.meta.env.VITE_FIREBASE_*
│   ├── seed.ts               # Export SEED_DATA đúng cấu trúc JSON ở mục 6
│   ├── device.ts             # Lấy/tạo deviceId UUID lưu trong localStorage
│   ├── tournament.ts         # computeStandings, resolvePair, resolveMatchRules(lateMode), computeRefCounts, suggestNextRef
│   ├── badminton.ts          # replaySetState(initialServe, pointHistory), isSetWon, isMatchWon, checkAlerts
│   └── stats.ts              # computeFunStats (maxTieCount, longestStreak, topScoringPair)
├── components/
│   ├── BottomNav.tsx
│   ├── LiveCourtCard.tsx
│   ├── StandingsTable.tsx
│   ├── BracketVertical.tsx
│   ├── PodiumCard.tsx
│   ├── PocketRulesModal.tsx
│   ├── RefHandoffView.tsx
│   ├── RefScoringView.tsx
│   └── RefWaitingView.tsx
└── pages/
    ├── LivePage.tsx
    ├── BracketPage.tsx
    ├── RefereePage.tsx
    ├── RulesPage.tsx
    └── AdminPage.tsx
```

---

## 8. Thứ tự triển khai (MVP trước, phần phụ sau)

1. **MVP (ưu tiên hoàn thành trước, chạy ổn định để test):**
   - Khởi tạo Vite + Tailwind + Firebase Realtime Database + auto-seed dữ liệu nếu node rỗng (và nút Reset trong `/admin`).
   - 4 tab chính + route `/admin` có khóa `VITE_ADMIN_PIN`.
   - Khóa `1 sân = 1 thiết bị` bằng `runTransaction` + vòng lặp `HANDOFF` / `IN_PROGRESS` / `WAITING` đồng bộ giữa 2 máy chính & màn `Sân Live`.
   - Chấm điểm `+1` / `Undo` / `Đổi bên` / `Kết thúc trận` (tự tính thắng set/trận theo `bestOf`, `target`, `cap` và hỗ trợ `lateMode`).
   - BXH Bảng A/B + nhánh Playoff + gợi ý trọng tài ít cầm máy nhất tự động cập nhật.
2. **Nâng cấp trải nghiệm (làm tiếp ngay khi MVP xong):**
   - Trợ lý giao cầu đánh đôi ô Chẵn/Lẻ (tính bằng `replaySetState`).
   - Banner nhắc đổi sân (`11` hoặc `8`), `Match point`, gợi ý câu hô điểm & `Wake Lock API`.
   - Bộ lọc "Của tôi" (`localStorage`), bục trao giải bắn pháo giấy (`canvas-confetti`), và thống kê vui sau giải.
