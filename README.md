# Quản lý Nhà trọ — QuanLyNhaTroDB

Ứng dụng web quản lý nhà trọ cho thuê trọ: quản lý khu trọ, phòng, tài sản bàn giao, hợp đồng, dịch vụ, chỉ số điện nước, hóa đơn, thanh toán, thu chi/lợi nhuận, sự cố, thông báo và dashboard vận hành kèm trợ lý AI.

## Công nghệ

| Thành phần | Công nghệ |
| --- | --- |
| Frontend (`client/`) | React 19, Vite, Tailwind CSS v4, TypeScript |
| Backend (`server/`) | Node.js, Express, TypeScript, Zod, JWT, bcrypt, `mssql` |
| Cơ sở dữ liệu | Microsoft SQL Server, database `QuanLyNhaTroDB` |
| Tích hợp tùy chọn | DeepSeek API cho Trợ lý AI (không có key vẫn dùng câu trả lời tóm tắt từ dữ liệu thật) |

## Tính năng chính

- Phân quyền 3 vai trò: `ADMIN`, `LANDLORD`, `TENANT`.
- Đăng ký / đăng nhập JWT; validate chặt thông tin đăng ký ở cả server và client (họ tên, username, email, số điện thoại Việt Nam, mật khẩu mạnh, chống trùng); checklist 6 điều kiện mật khẩu cập nhật real-time.
- Khôi phục mật khẩu 2 bước: quên mật khẩu (email) → nhập mã khôi phục 6 số hiệu lực 15 phút + mật khẩu mới; môi trường dev trả mã demo `dev_reset_code` (không cần SMTP).
- Quản lý khu trọ, chuyển đổi **Danh sách / Sơ đồ tầng**, nhóm phòng theo khu trọ & tầng, màu trạng thái `AVAILABLE` xanh / `OCCUPIED` cam / `MAINTENANCE` xám.
- Quản lý tài sản phòng (tivi, máy lạnh, tủ lạnh, bàn ghế, tình trạng bàn giao) ngay trong trang Phòng.
- Người thuê chưa có hợp đồng vẫn xem được khối "Xem phòng còn trống" (API `/api/rooms/available`) và gửi yêu cầu/liên hệ chủ trọ qua điện thoại/email.
- Hợp đồng thuê: lập, gia hạn, thanh lý; tự cập nhật trạng thái phòng.
- Dịch vụ bắt buộc/tùy chọn và ghi chỉ số điện nước theo tháng; tự cảnh báo bất thường khi tiêu thụ tăng hơn 30%.
- Lập hóa đơn hàng tháng tự động, ghi nhận thanh toán, theo dõi công nợ.
- In / xuất PDF hóa đơn bằng mẫu in sạch (`window.print()` + `@media print`), không lỗi font tiếng Việt.
- Xuất báo cáo hóa đơn ra file `.csv` UTF-8 BOM để mở bằng Excel không lỗi font.
- Thu chi / lợi nhuận: quản lý chi phí bảo trì, điện chung, nước chung, lương...; Dashboard hiển thị `Doanh thu − Chi phí = Lợi nhuận`.
- Sự cố & sửa chữa, thông báo toàn khu / theo tòa nhà / cá nhân.
- Dashboard KPI, kết quả kinh doanh, biểu đồ doanh thu/chi phí 6 tháng, dự báo doanh thu tháng tới (trung bình tối đa 3 tháng gần nhất có hóa đơn), cảnh báo hợp đồng sắp hết hạn, điện nước bất thường và Trợ lý AI.

## Cấu trúc thư mục

```text
quan-ly-nha-tro/
├── client/                 # React + Vite + Tailwind v4
│   └── src/
│       ├── components/     # Layout, UI dùng chung, modal tài sản phòng
│       ├── context/        # AuthContext, ToastContext
│       ├── pages/          # Auth, Dashboard, Rooms, Contracts, Utilities, Invoices, Expenses...
│       ├── services/       # Gọi REST API /api/*
│       ├── types/          # Kiểu dữ liệu TypeScript
│       └── utils/          # Format, CSV, mẫu in hóa đơn
├── server/                 # Express + TypeScript + SQL Server
│   ├── db/init.sql         # Tạo schema 12 bảng
│   ├── src/
│   │   ├── db/seed.ts      # Seed dữ liệu mẫu idempotent
│   │   ├── routes/         # Định nghĩa route /api/*
│   │   ├── controllers/    # Validate body/query + gọi service
│   │   ├── services/       # Nghiệp vụ & phân quyền
│   │   ├── repositories/   # Truy vấn SQL tham số hóa
│   │   ├── middlewares/    # Auth, validate, xử lý lỗi
│   │   └── utils/          # HttpError, ownership, validation...
│   └── .env                # Cấu hình môi trường (không commit secret thật)
├── docs/
│   ├── SPEC.md             # Đặc tả yêu cầu & hợp đồng API
│   └── ERD.md              # Sơ đồ ERD bằng Mermaid
└── README.md
```

## Yêu cầu môi trường

- Node.js 20+ (dự án đã chạy kiểm chứng trên Node 24).
- Microsoft SQL Server đang chạy và truy cập được qua TCP (mặc định cổng `1433`), tài khoản có quyền tạo database.

## Cấu hình

Tạo/kiểm tra file `server/.env`:

```env
PORT=3000
DB_HOST=localhost
DB_PORT=1433
DB_NAME=QuanLyNhaTroDB
DB_USER=sa
DB_PASSWORD=your_sql_password
JWT_SECRET=your_jwt_secret_at_least_32_chars
# Tùy chọn cho Trợ lý AI:
# DEEPSEEK_API_KEY=...
# DEEPSEEK_API_URL=https://api.deepseek.com/chat/completions
# DEEPSEEK_MODEL=deepseek-chat
```

Client mặc định gọi API qua proxy `/api` -> `http://localhost:3000` khi chạy `npm run dev`. Có thể đặt biến `VITE_API_BASE_URL` nếu deploy client/server khác origin.

## Cài đặt & chạy

### 1. Khởi tạo database và dữ liệu mẫu

```bash
cd server
npm install
npm run db:init
npm run db:seed
```

- `npm run db:init`: tạo database `QuanLyNhaTroDB` và 12 bảng (idempotent).
- `npm run db:seed`: chèn dữ liệu demo idempotent (chạy lại nhiều lần không bị trùng).
- Muốn chạy lại hoàn toàn trên database sạch: xóa database `QuanLyNhaTroDB` rồi chạy lại `npm run db:init` và `npm run db:seed`.

### 2. Chạy backend

```bash
cd server
npm run dev
```

API chạy tại `http://localhost:3000/api`. Kiểm tra nhanh: `GET http://localhost:3000/api/health`.

### 3. Chạy frontend

```bash
cd client
npm install
npm run dev
```

Mở `http://localhost:5173`.

### 4. Build & kiểm tra kiểu

```bash
cd server && npm run typecheck && npm run build
cd client && npm run typecheck && npm run build
```

## Tài khoản demo

| Vai trò | Tên đăng nhập | Mật khẩu | Ghi chú |
| --- | --- | --- | --- |
| Quản trị viên (`ADMIN`) | `admin` | `Admin@123` | Toàn quyền hệ thống |
| Chủ trọ (`LANDLORD`) | `landlord` | `Landlord@123` | Quản lý 2 khu trọ mẫu |
| Người thuê (`TENANT`) | `tenant` | `Tenant@123` | Phòng A101, hợp đồng `EXPIRING` sắp hết hạn |
| Người thuê mẫu khác | `tenant2`, `tenant3`, `tenant4` | `Tenant@123` | Dữ liệu đa dạng hơn cho bảng hợp đồng / hóa đơn |

## Dữ liệu seed mẫu

- 2 khu trọ: **Nhà trọ Hòa Bình** và **Nhà trọ Minh Anh**, 10 phòng chia tầng 1–3, đủ trạng thái `OCCUPIED`, `AVAILABLE`, `MAINTENANCE`.
- Dịch vụ mỗi khu: Điện (kWh), Nước (m3), Rác, Wifi, Giữ xe (bắt buộc/tùy chọn).
- 4 hợp đồng `ACTIVE` / `EXPIRING` (hợp đồng của `tenant` tại phòng A101 hết hạn trong 12 ngày).
- Chỉ số điện nước 5 tháng gần nhất, có 2 phòng tăng tiêu thụ hơn 30% (`is_anomaly = 1`).
- Hóa đơn 3 kỳ gần nhất đủ `UNPAID`, `PARTIAL`, `PAID` kèm bản ghi `Payments`.
- Chi phí thu chi 2 kỳ gần nhất để Dashboard hiển thị doanh thu − chi phí = lợi nhuận.
- Tài sản mẫu cho từng phòng, 4 sự cố (OPEN / IN_PROGRESS / RESOLVED), 4 thông báo (global, theo tòa nhà, cá nhân cho `tenant`).

## API chính

Tất cả API dưới tiền tố `/api`. Các API bảo vệ dùng header `Authorization: Bearer <token>`.

- Auth: `POST /auth/register`, `POST /auth/login`, `POST /auth/forgot-password`, `POST /auth/reset-password`, `GET /auth/me`
- Khu trọ & phòng: `GET/POST/PUT/DELETE /buildings`, `GET/POST/PUT/DELETE /rooms`, `GET /rooms/available`
- Tài sản phòng: `GET/POST /rooms/:id/assets`, `PUT/DELETE /rooms/:id/assets/:assetId`
- Hợp đồng: `GET/POST /contracts`, `PATCH /contracts/:id/renew`, `PATCH /contracts/:id/end`
- Dịch vụ & điện nước: `GET/POST/PUT/DELETE /services`, `GET/POST /utilities`
- Hóa đơn & thanh toán: `GET /invoices`, `POST /invoices/generate`, `POST /invoices/:id/payments`
- Thu chi: `GET/POST /expenses`, `PUT/DELETE /expenses/:id` (`ADMIN`/`LANDLORD`)
- Sự cố: `GET/POST /incidents`, `PATCH /incidents/:id/status`
- Thông báo: `GET/POST /notifications`, `PATCH /notifications/:id/read`
- Dashboard & AI: `GET /dashboard/summary`, `POST /dashboard/assistant`, `POST /ai/ask`
