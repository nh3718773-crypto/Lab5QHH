# Technologia — Web Bán Thiết Bị Điện Tử (Vue 3 + Vite + JSON Server + SePay)

Ứng dụng web bán thiết bị điện tử xây dựng bằng **Vue 3 + Vite**, sử dụng **JSON Server** (`db.json`) làm cơ sở dữ liệu và tích hợp thanh toán **VietQR + Webhook SePay**.

---

## 1. Yêu cầu môi trường

- **Node.js** (khuyến nghị v18 trở lên)
- **npm** đi kèm Node.js
- *(Tùy chọn)* **Cloudflare Tunnel (`cloudflared`)** để nhận Webhook SePay khi chạy ở máy local:
  ```bash
  winget install Cloudflare.cloudflared
  ```

---

## 2. Cài đặt phụ thuộc

Tại thư mục gốc của dự án:

```bash
npm install
```

> **Lưu ý trên Windows PowerShell:** Nếu gặp lỗi `npm.ps1 cannot be loaded because running scripts is disabled`, hãy chạy bằng `npm.cmd` (ví dụ: `npm.cmd install`, `npm.cmd run dev`) hoặc dùng **Command Prompt (cmd)**.

---

## 3. Cấu hình biến môi trường (`.env`)

Tạo file `.env` ở thư mục gốc (tham khảo [.env.example](.env.example)):

```env
# Google OAuth Client ID (tùy chọn, nếu không điền sẽ dùng modal đăng nhập giả lập)
VITE_GOOGLE_CLIENT_ID=

# Facebook App ID (tùy chọn)
VITE_FACEBOOK_APP_ID=

# Cấu hình SePay QR & API
VITE_SEPAY_BANK_CODE=BIDV
VITE_SEPAY_ACCOUNT_NUMBER=so_tai_khoan_cua_ban
VITE_SEPAY_ACCOUNT_NAME=TEN_CHU_TAI_KHOAN
VITE_SEPAY_API_TOKEN=api_token_tu_my_sepay_vn

# (Tùy chọn) API Key bảo mật cho Webhook SePay nếu có bật ở bước Bảo mật trên SePay
SEPAY_WEBHOOK_API_KEY=
```

---

## 4. Cách khởi chạy dự án

Mở **3 terminal** tại thư mục gốc của dự án:

- **Terminal 1 — Chạy JSON Server (`http://localhost:3000`):**
  ```bash
  npm run server
  ```
- **Terminal 2 — Chạy SePay Webhook server (`http://localhost:3002`):**
  ```bash
  npm run webhook
  ```
- **Terminal 3 — Chạy giao diện web Vite (`http://localhost:5173`):**
  ```bash
  npm run dev
  ```

Sau đó mở trình duyệt tại **`http://localhost:5173`**.

---

## 5. Cấu hình SePay Webhook (nhận xác nhận chuyển khoản ở local)

Vì server SePay không thể gọi trực tiếp vào `localhost`, cần mở tunnel cho port `3002`:

1. Mở thêm một terminal và chạy:
   ```bash
   cloudflared tunnel --url http://localhost:3002
   ```
2. Copy đường dẫn `https://....trycloudflare.com` vừa tạo.
3. Vào **`https://my.sepay.vn` → Tích hợp WebHooks → Thêm Webhook**:
   - **URL nhận webhook**: `https://<domain-trycloudflare>/api/sepay-webhook`
   - **Loại giao dịch**: `Tiền vào`
   - **Định dạng dữ liệu**: `JSON (application/json)`
   - **Tài khoản**: chọn đúng tài khoản ngân hàng nhận tiền của bạn.
   - **Bảo mật**: chọn `Không có` (hoặc chọn `API Key` và điền trùng với `SEPAY_WEBHOOK_API_KEY` trong `.env`).

---

## 6. Cấu trúc dữ liệu chính

- **`db.json`**:
  - `categories`: Danh mục sản phẩm
  - `products`: Danh sách thiết bị điện tử
  - `carts`: Giỏ hàng theo `userId` (đồng bộ cùng `localStorage`, ưu tiên đọc từ `localStorage`)
  - `orders`: Đơn hàng đã đặt và trạng thái thanh toán
  - `payments`: Lịch sử giao dịch đã thanh toán thành công
- **Build production:**
  ```bash
  npm run build
  ```
