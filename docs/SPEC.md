# SPEC — Ứng dụng Web Quản lý Nhà trọ (QuanLyNhaTroDB)

## 1. Stack & Môi trường
- Frontend (`client/`): React 19 + Vite + Tailwind CSS v4 + TypeScript.
- Backend (`server/`): Node.js + Express + TypeScript (`tsx` dev).
- Database: SQL Server (`keone-sqlserver`), database mới `QuanLyNhaTroDB`.
- Auth: JWT + bcrypt (cost 10).

## 2. Vai trò (Roles)
- `ADMIN`: Toàn quyền hệ thống (tạo/khóa tài khoản, quản lý toàn bộ khu trọ, xem báo cáo).
- `LANDLORD`: Chủ nhà trọ (quản lý khu trọ, phòng, người thuê, hợp đồng, điện nước, hóa đơn, sự cố, thông báo).
- `TENANT`: Người thuê (xem phòng đang thuê, hợp đồng, chỉ số điện nước, hóa đơn, gửi yêu cầu sự cố, đọc thông báo).

## 3. Schema SQL Server (13 bảng)
1. `Users` (`id` PK, `username` UNIQUE, `password_hash`, `full_name`, `phone`, `email`, `cccd`, `role`, `is_active`, `created_at`)
2. `Buildings` (`id` PK, `name`, `address`, `owner_id` FK->Users, `total_floors`, `created_at`)
3. `Rooms` (`id` PK, `building_id` FK->Buildings, `floor`, `room_code`, `price`, `area`, `max_occupants`, `status` [`AVAILABLE`/`OCCUPIED`/`MAINTENANCE`], `description`)
4. `Services` (`id` PK, `building_id` FK->Buildings, `name`, `unit`, `unit_price`, `is_mandatory`)
5. `Contracts` (`id` PK, `room_id` FK->Rooms, `tenant_id` FK->Users, `start_date`, `end_date`, `deposit`, `monthly_rent`, `status` [`ACTIVE`/`EXPIRING`/`ENDED`], `created_at`)
6. `UtilityReadings` (`id` PK, `room_id` FK->Rooms, `billing_month` [YYYY-MM], `electric_old`, `electric_new`, `water_old`, `water_new`, `recorded_at`, UNIQUE(`room_id`, `billing_month`))
7. `Invoices` (`id` PK, `contract_id` FK->Contracts, `billing_month`, `room_fee`, `electric_fee`, `water_fee`, `service_fee`, `total_amount`, `paid_amount`, `status` [`UNPAID`/`PARTIAL`/`PAID`], `due_date`, `created_at`)
8. `Payments` (`id` PK, `invoice_id` FK->Invoices, `amount`, `method` [`CASH`/`BANK_TRANSFER`], `note`, `paid_at`, `confirmed_by` FK->Users)
9. `Incidents` (`id` PK, `room_id` FK->Rooms, `tenant_id` FK->Users, `title`, `description`, `priority` [`LOW`/`MEDIUM`/`HIGH`], `status` [`OPEN`/`IN_PROGRESS`/`RESOLVED`], `created_at`, `resolved_at`)
10. `Notifications` (`id` PK, `user_id` FK->Users NULL, `building_id` FK->Buildings NULL, `title`, `content`, `is_read`, `created_at`)
11. `Expenses` (`id` PK, `building_id` FK->Buildings, `title`, `category` [`MAINTENANCE`/`ELECTRICITY`/`WATER`/`SALARY`/`OTHER`], `amount`, `expense_date`, `description`, `created_by` FK->Users NULL, `created_at`)
12. `RoomAssets` (`id` PK, `room_id` FK->Rooms, `name`, `category` [`TV`/`AIR_CONDITIONER`/`FRIDGE`/`FURNITURE`/`OTHER`], `quantity`, `asset_condition` [`GOOD`/`FAIR`/`DAMAGED`], `note`, `created_at`)
13. `PasswordResetTokens` (`id` PK, `user_id` FK->Users, `token_hash`, `expires_at`, `used_at` NULL, `created_at`) — mã khôi phục 6 số, hết hạn sau 15 phút, chỉ lưu hash SHA-256

Xem sơ đồ quan hệ đầy đủ tại `docs/ERD.md`.

## 4. Hợp đồng API
### Auth
- `POST /api/auth/register` (public, tạo `TENANT`; validate full_name 2–100 ký tự, username `^[a-zA-Z0-9._]{4,30}$`, email hợp lệ lowercase, phone `^0[35789]\d{8}$`, password mạnh ≥8 ký tự có hoa/thường/số/ký tự đặc biệt, không khoảng trắng; trùng username/email/phone trả 409; bỏ qua role client gửi)
- `POST /api/auth/login` (public, trả JWT + user info)
- `POST /api/auth/forgot-password` (public, nhận email; tạo mã khôi phục 6 số hiệu lực 15 phút; ở môi trường dev trả thêm `dev_reset_code` để demo không cần SMTP)
- `POST /api/auth/reset-password` (public, nhận email + mã khôi phục + `new_password` đạt chuẩn mật khẩu mạnh; mã chỉ dùng 1 lần, kiểm tra sai mã/hết hạn)
- `GET /api/auth/me` (auth)

### Buildings & Rooms
- `GET /api/buildings`, `POST /api/buildings`, `PUT /api/buildings/:id`, `DELETE /api/buildings/:id`
- `GET /api/rooms?building_id=&floor=&status=&search=`
- `GET /api/rooms/available` (auth: danh sách phòng `AVAILABLE` kèm thông tin khu trọ và liên hệ chủ trọ cho người thuê chưa có hợp đồng)
- `POST /api/rooms`, `PUT /api/rooms/:id`, `DELETE /api/rooms/:id` (`ADMIN`/`LANDLORD`)
- `GET /api/rooms/:id/assets`, `POST /api/rooms/:id/assets`, `PUT /api/rooms/:id/assets/:assetId`, `DELETE /api/rooms/:id/assets/:assetId` (ghi/sửa/xóa: `ADMIN`/`LANDLORD`; `TENANT` chỉ xem phòng đang thuê)

### Services & Contracts
- `GET /api/services?building_id=`, `POST /api/services`, `PUT /api/services/:id`
- `GET /api/contracts?status=&room_id=` (lọc theo `tenant_id` nếu là `TENANT`)
- `POST /api/contracts` (tạo hợp đồng -> tự đổi `Rooms.status` sang `OCCUPIED`)
- `PATCH /api/contracts/:id/renew` (gia hạn `end_date`)
- `PATCH /api/contracts/:id/end` (thanh lý -> tự đổi `Rooms.status` sang `AVAILABLE`)

### Utilities, Invoices & Payments
- `GET /api/utilities?month=YYYY-MM&building_id=`
- `POST /api/utilities` (validate `new >= old`, tự gắn cờ `is_anomaly: true` nếu tiêu thụ điện/nước tăng > 30% so với tháng trước)
- `GET /api/invoices?month=&status=` (tự lọc theo user nếu là `TENANT`)
- `POST /api/invoices/generate` (lập hóa đơn tự động theo `billing_month` từ `Contracts` + `UtilityReadings` + `Services`)
- `POST /api/invoices/:id/payments` (ghi nhận thanh toán, tự cập nhật `paid_amount` và `status` của hóa đơn)

### Incidents, Notifications, Expenses & Dashboard
- `GET /api/incidents`, `POST /api/incidents`, `PATCH /api/incidents/:id/status`
- `GET /api/notifications`, `POST /api/notifications`, `PATCH /api/notifications/:id/read`
- `GET /api/expenses?month=&building_id=`, `POST /api/expenses`, `PUT /api/expenses/:id`, `DELETE /api/expenses/:id` (`ADMIN`/`LANDLORD`)
- `GET /api/dashboard/summary` (KPI phòng trống/đang thuê, doanh thu tháng, chi phí tháng, lợi nhuận = doanh thu - chi phí, công nợ, hợp đồng sắp hết hạn trong 30 ngày, cảnh báo điện nước bất thường, `revenue_history` 6 tháng và `revenue_forecast` tháng tới dựa trên trung bình tối đa 3 tháng gần nhất có hóa đơn)
- `POST /api/dashboard/assistant` và `POST /api/ai/ask` (chỉ `ADMIN`/`LANDLORD`: nhận câu hỏi tự nhiên, query SQL lấy số liệu thật rồi gọi Google Gemini API trả lời tự nhiên bằng tiếng Việt; thiếu key hoặc lỗi API thì fallback về tóm tắt từ DB)

## 5. Màn hình Frontend
1. Đăng nhập / Đăng ký / Quên & Đặt lại mật khẩu (checklist 6 điều kiện mật khẩu real-time; luồng 2 bước email -> mã khôi phục + mật khẩu mới)
2. Dashboard tổng quan (4 KPI + kết quả kinh doanh + biểu đồ doanh thu/chi phí 6 tháng + dự báo tháng tới + cảnh báo hợp đồng sắp hết hạn & điện nước tăng >30% + widget Trợ lý AI nút tròn nổi góc dưới phải cho `ADMIN`/`LANDLORD`)
3. Khu trọ & Sơ đồ phòng theo từng tầng (chuyển đổi Danh sách / Sơ đồ tầng, nhóm theo khu trọ và tầng, màu trạng thái AVAILABLE xanh / OCCUPIED cam / MAINTENANCE xám, lọc, thêm/sửa/xóa, modal tài sản phòng)
4. Hợp đồng & Người thuê (lập, gia hạn, thanh lý)
5. Dịch vụ & Ghi chỉ số điện nước theo tháng
6. Hóa đơn & Ghi nhận thanh toán / Công nợ (in/xuất PDF bằng `window.print()` + `@media print`, xuất CSV UTF-8 BOM)
7. Thu chi & Lợi nhuận (CRUD chi phí, hiển thị doanh thu - chi phí = lợi nhuận trên Dashboard)
8. Sự cố & Sửa chữa
9. Thông báo
10. Cổng `TENANT` (xem phòng, tài sản, chỉ số, hóa đơn cá nhân, gửi báo hỏng; nếu chưa có hợp đồng hiển thị khối "Xem phòng còn trống" lấy từ `/api/rooms/available` kèm liên hệ chủ trọ)
