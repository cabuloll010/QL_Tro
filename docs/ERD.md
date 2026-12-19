# ERD — QuanLyNhaTroDB

Sơ đồ quan hệ thực thể của 13 bảng hiện có trong `server/db/init.sql`. Khóa ngoại nullable được ghi chú `"NULL"`; các giá trị enum được mô tả trong comment của cột.

```mermaid
erDiagram
    Users ||--o{ Buildings : "sở hữu (owner_id)"
    Users ||--o{ Contracts : "thuê (tenant_id)"
    Users ||--o{ Incidents : "báo sự cố (tenant_id)"
    Users ||--o{ Notifications : "nhận (user_id, NULL = toàn cục)"
    Users ||--o{ Payments : "xác nhận (confirmed_by)"
    Users ||--o{ Expenses : "tạo (created_by)"
    Users ||--o{ PasswordResetTokens : "tạo mã khôi phục (user_id)"

    Buildings ||--o{ Rooms : "có (building_id)"
    Buildings ||--o{ Services : "cung cấp (building_id)"
    Buildings ||--o{ Expenses : "phát sinh (building_id)"
    Buildings ||--o{ Notifications : "gửi theo tòa nhà (building_id)"

    Rooms ||--o{ Contracts : "ký (room_id)"
    Rooms ||--o{ UtilityReadings : "ghi chỉ số (room_id)"
    Rooms ||--o{ Incidents : "có sự cố (room_id)"
    Rooms ||--o{ RoomAssets : "bàn giao tài sản (room_id)"

    Contracts ||--o{ Invoices : "lập hóa đơn (contract_id)"
    Invoices ||--o{ Payments : "thanh toán (invoice_id)"

    Users {
        int id PK
        nvarchar username UK "UNIQUE"
        nvarchar password_hash
        nvarchar full_name
        nvarchar phone "SĐT VN 10 số"
        nvarchar email "chuẩn hóa lowercase"
        nvarchar cccd "NULL"
        nvarchar role "ADMIN | LANDLORD | TENANT"
        bit is_active
        datetime2 created_at
    }

    Buildings {
        int id PK
        nvarchar name
        nvarchar address
        int owner_id FK "-> Users.id"
        int total_floors
        datetime2 created_at
    }

    Rooms {
        int id PK
        int building_id FK "-> Buildings.id"
        int floor
        nvarchar room_code "UNIQUE theo building_id"
        decimal price
        decimal area "NULL"
        int max_occupants
        nvarchar status "AVAILABLE | OCCUPIED | MAINTENANCE"
        nvarchar description "NULL"
    }

    Services {
        int id PK
        int building_id FK "-> Buildings.id"
        nvarchar name
        nvarchar unit "kWh | m3 | tháng"
        decimal unit_price
        bit is_mandatory
    }

    Contracts {
        int id PK
        int room_id FK "-> Rooms.id"
        int tenant_id FK "-> Users.id"
        date start_date
        date end_date
        decimal deposit
        decimal monthly_rent
        nvarchar status "ACTIVE | EXPIRING | ENDED"
        datetime2 created_at
    }

    UtilityReadings {
        int id PK
        int room_id FK "-> Rooms.id"
        char billing_month "YYYY-MM, UNIQUE theo room_id"
        decimal electric_old
        decimal electric_new ">= electric_old"
        decimal water_old
        decimal water_new ">= water_old"
        bit is_anomaly "tăng > 30% so với kỳ trước"
        datetime2 recorded_at
    }

    Invoices {
        int id PK
        int contract_id FK "-> Contracts.id"
        char billing_month "YYYY-MM"
        decimal room_fee
        decimal electric_fee
        decimal water_fee
        decimal service_fee
        decimal total_amount
        decimal paid_amount
        nvarchar status "UNPAID | PARTIAL | PAID"
        date due_date "NULL"
        datetime2 created_at
    }

    Payments {
        int id PK
        int invoice_id FK "-> Invoices.id"
        decimal amount
        nvarchar method "CASH | BANK_TRANSFER"
        nvarchar note "NULL"
        datetime2 paid_at
        int confirmed_by FK "NULL -> Users.id"
    }

    Incidents {
        int id PK
        int room_id FK "-> Rooms.id"
        int tenant_id FK "-> Users.id"
        nvarchar title
        nvarchar description "NULL"
        nvarchar priority "LOW | MEDIUM | HIGH"
        nvarchar status "OPEN | IN_PROGRESS | RESOLVED"
        datetime2 created_at
        datetime2 resolved_at "NULL"
    }

    Notifications {
        int id PK
        int user_id FK "NULL -> Users.id"
        int building_id FK "NULL -> Buildings.id"
        nvarchar title
        nvarchar content "NULL"
        bit is_read
        datetime2 created_at
    }

    Expenses {
        int id PK
        int building_id FK "-> Buildings.id"
        nvarchar title
        nvarchar category "MAINTENANCE | ELECTRICITY | WATER | SALARY | OTHER"
        decimal amount ">= 0"
        date expense_date
        nvarchar description "NULL"
        int created_by FK "NULL -> Users.id"
        datetime2 created_at
    }

    RoomAssets {
        int id PK
        int room_id FK "-> Rooms.id"
        nvarchar name
        nvarchar category "TV | AIR_CONDITIONER | FRIDGE | FURNITURE | OTHER"
        int quantity ">= 1"
        nvarchar asset_condition "GOOD | FAIR | DAMAGED"
        nvarchar note "NULL"
        datetime2 created_at
    }

    PasswordResetTokens {
        int id PK
        int user_id FK "-> Users.id"
        nvarchar token_hash "SHA-256 của mã OTP 6 số"
        datetime2 expires_at "hết hạn sau 15 phút"
        datetime2 used_at "NULL nếu chưa sử dụng"
        datetime2 created_at
    }
```

## Ghi chú thiết kế

- `Users.username` có ràng buộc `UNIQUE`; các quy tắc trùng `email`/`phone` được kiểm tra ở tầng service khi đăng ký (trả HTTP 409 kèm thông báo tiếng Việt).
- `Rooms` ràng buộc `UNIQUE (building_id, room_code)` và `CHECK` trạng thái.
- `UtilityReadings` ràng buộc `UNIQUE (room_id, billing_month)` và `CHECK` chỉ số mới lớn hơn hoặc bằng chỉ số cũ.
- `Invoices` ràng buộc `UNIQUE (contract_id, billing_month)` để tránh lập trùng hóa đơn một kỳ.
- `Notifications.user_id` và `Notifications.building_id` để `NULL` cho thông báo toàn cục/theo tòa nhà; thông báo cá nhân gắn `user_id`.
- `Expenses` dùng cho dashboard lợi nhuận: `Doanh thu (Invoices.paid_amount) − Chi phí (Expenses.amount) = Lợi nhuận`.
- `RoomAssets` lưu tình trạng bàn giao tài sản phòng trong cột `asset_condition` (ánh xạ ra API field `condition`).
- `PasswordResetTokens` lưu hash SHA-256 của mã khôi phục 6 số, có thời hạn 15 phút (`expires_at`), đánh dấu đã dùng bằng `used_at`; mỗi lần yêu cầu mã mới sẽ vô hiệu hóa các mã chưa dùng trước đó.
