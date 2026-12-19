IF DB_ID(N'QuanLyNhaTroDB') IS NULL
BEGIN
  CREATE DATABASE QuanLyNhaTroDB;
END
GO

USE QuanLyNhaTroDB;
GO

IF OBJECT_ID(N'dbo.Users', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.Users (
    id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    username NVARCHAR(100) NOT NULL UNIQUE,
    password_hash NVARCHAR(255) NOT NULL,
    full_name NVARCHAR(150) NOT NULL,
    phone NVARCHAR(30) NULL,
    email NVARCHAR(150) NULL,
    cccd NVARCHAR(30) NULL,
    role NVARCHAR(20) NOT NULL CHECK (role IN (N'ADMIN', N'LANDLORD', N'TENANT')),
    is_active BIT NOT NULL CONSTRAINT DF_Users_is_active DEFAULT (1),
    created_at DATETIME2 NOT NULL CONSTRAINT DF_Users_created_at DEFAULT (SYSDATETIME())
  );
END
GO

IF OBJECT_ID(N'dbo.Buildings', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.Buildings (
    id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    name NVARCHAR(150) NOT NULL,
    address NVARCHAR(300) NOT NULL,
    owner_id INT NOT NULL,
    total_floors INT NOT NULL CONSTRAINT DF_Buildings_total_floors DEFAULT (1),
    created_at DATETIME2 NOT NULL CONSTRAINT DF_Buildings_created_at DEFAULT (SYSDATETIME()),
    CONSTRAINT FK_Buildings_Users FOREIGN KEY (owner_id) REFERENCES dbo.Users(id)
  );
END
GO

IF OBJECT_ID(N'dbo.Rooms', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.Rooms (
    id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    building_id INT NOT NULL,
    floor INT NOT NULL,
    room_code NVARCHAR(20) NOT NULL,
    price DECIMAL(12,2) NOT NULL,
    area DECIMAL(8,2) NULL,
    max_occupants INT NOT NULL CONSTRAINT DF_Rooms_max_occupants DEFAULT (1),
    status NVARCHAR(20) NOT NULL CONSTRAINT DF_Rooms_status DEFAULT (N'AVAILABLE')
      CHECK (status IN (N'AVAILABLE', N'OCCUPIED', N'MAINTENANCE')),
    description NVARCHAR(500) NULL,
    CONSTRAINT FK_Rooms_Buildings FOREIGN KEY (building_id) REFERENCES dbo.Buildings(id),
    CONSTRAINT UQ_Rooms_building_room_code UNIQUE (building_id, room_code)
  );
END
GO

IF OBJECT_ID(N'dbo.Services', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.Services (
    id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    building_id INT NOT NULL,
    name NVARCHAR(150) NOT NULL,
    unit NVARCHAR(50) NOT NULL,
    unit_price DECIMAL(12,2) NOT NULL,
    is_mandatory BIT NOT NULL CONSTRAINT DF_Services_is_mandatory DEFAULT (0),
    CONSTRAINT FK_Services_Buildings FOREIGN KEY (building_id) REFERENCES dbo.Buildings(id)
  );
END
GO

IF OBJECT_ID(N'dbo.Contracts', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.Contracts (
    id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    room_id INT NOT NULL,
    tenant_id INT NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    deposit DECIMAL(12,2) NOT NULL CONSTRAINT DF_Contracts_deposit DEFAULT (0),
    monthly_rent DECIMAL(12,2) NOT NULL,
    status NVARCHAR(20) NOT NULL CONSTRAINT DF_Contracts_status DEFAULT (N'ACTIVE')
      CHECK (status IN (N'ACTIVE', N'EXPIRING', N'ENDED')),
    created_at DATETIME2 NOT NULL CONSTRAINT DF_Contracts_created_at DEFAULT (SYSDATETIME()),
    CONSTRAINT FK_Contracts_Rooms FOREIGN KEY (room_id) REFERENCES dbo.Rooms(id),
    CONSTRAINT FK_Contracts_Users FOREIGN KEY (tenant_id) REFERENCES dbo.Users(id)
  );
END
GO

IF OBJECT_ID(N'dbo.UtilityReadings', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.UtilityReadings (
    id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    room_id INT NOT NULL,
    billing_month CHAR(7) NOT NULL,
    electric_old DECIMAL(12,2) NOT NULL,
    electric_new DECIMAL(12,2) NOT NULL,
    water_old DECIMAL(12,2) NOT NULL,
    water_new DECIMAL(12,2) NOT NULL,
    is_anomaly BIT NOT NULL CONSTRAINT DF_UtilityReadings_is_anomaly DEFAULT (0),
    recorded_at DATETIME2 NOT NULL CONSTRAINT DF_UtilityReadings_recorded_at DEFAULT (SYSDATETIME()),
    CONSTRAINT FK_UtilityReadings_Rooms FOREIGN KEY (room_id) REFERENCES dbo.Rooms(id),
    CONSTRAINT UQ_UtilityReadings_room_month UNIQUE (room_id, billing_month),
    CONSTRAINT CK_UtilityReadings_electric CHECK (electric_new >= electric_old),
    CONSTRAINT CK_UtilityReadings_water CHECK (water_new >= water_old)
  );
END
GO

IF OBJECT_ID(N'dbo.Invoices', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.Invoices (
    id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    contract_id INT NOT NULL,
    billing_month CHAR(7) NOT NULL,
    room_fee DECIMAL(12,2) NOT NULL CONSTRAINT DF_Invoices_room_fee DEFAULT (0),
    electric_fee DECIMAL(12,2) NOT NULL CONSTRAINT DF_Invoices_electric_fee DEFAULT (0),
    water_fee DECIMAL(12,2) NOT NULL CONSTRAINT DF_Invoices_water_fee DEFAULT (0),
    service_fee DECIMAL(12,2) NOT NULL CONSTRAINT DF_Invoices_service_fee DEFAULT (0),
    total_amount DECIMAL(12,2) NOT NULL CONSTRAINT DF_Invoices_total_amount DEFAULT (0),
    paid_amount DECIMAL(12,2) NOT NULL CONSTRAINT DF_Invoices_paid_amount DEFAULT (0),
    status NVARCHAR(20) NOT NULL CONSTRAINT DF_Invoices_status DEFAULT (N'UNPAID')
      CHECK (status IN (N'UNPAID', N'PARTIAL', N'PAID')),
    due_date DATE NULL,
    created_at DATETIME2 NOT NULL CONSTRAINT DF_Invoices_created_at DEFAULT (SYSDATETIME()),
    CONSTRAINT FK_Invoices_Contracts FOREIGN KEY (contract_id) REFERENCES dbo.Contracts(id),
    CONSTRAINT UQ_Invoices_contract_month UNIQUE (contract_id, billing_month)
  );
END
GO

IF OBJECT_ID(N'dbo.Payments', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.Payments (
    id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    invoice_id INT NOT NULL,
    amount DECIMAL(12,2) NOT NULL,
    method NVARCHAR(20) NOT NULL CHECK (method IN (N'CASH', N'BANK_TRANSFER')),
    note NVARCHAR(300) NULL,
    paid_at DATETIME2 NOT NULL CONSTRAINT DF_Payments_paid_at DEFAULT (SYSDATETIME()),
    confirmed_by INT NULL,
    CONSTRAINT FK_Payments_Invoices FOREIGN KEY (invoice_id) REFERENCES dbo.Invoices(id),
    CONSTRAINT FK_Payments_Users FOREIGN KEY (confirmed_by) REFERENCES dbo.Users(id)
  );
END
GO

IF OBJECT_ID(N'dbo.Incidents', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.Incidents (
    id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    room_id INT NOT NULL,
    tenant_id INT NOT NULL,
    title NVARCHAR(200) NOT NULL,
    description NVARCHAR(1000) NULL,
    priority NVARCHAR(20) NOT NULL CONSTRAINT DF_Incidents_priority DEFAULT (N'MEDIUM')
      CHECK (priority IN (N'LOW', N'MEDIUM', N'HIGH')),
    status NVARCHAR(20) NOT NULL CONSTRAINT DF_Incidents_status DEFAULT (N'OPEN')
      CHECK (status IN (N'OPEN', N'IN_PROGRESS', N'RESOLVED')),
    created_at DATETIME2 NOT NULL CONSTRAINT DF_Incidents_created_at DEFAULT (SYSDATETIME()),
    resolved_at DATETIME2 NULL,
    CONSTRAINT FK_Incidents_Rooms FOREIGN KEY (room_id) REFERENCES dbo.Rooms(id),
    CONSTRAINT FK_Incidents_Users FOREIGN KEY (tenant_id) REFERENCES dbo.Users(id)
  );
END
GO

IF OBJECT_ID(N'dbo.Notifications', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.Notifications (
    id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    user_id INT NULL,
    building_id INT NULL,
    title NVARCHAR(200) NOT NULL,
    content NVARCHAR(1000) NULL,
    is_read BIT NOT NULL CONSTRAINT DF_Notifications_is_read DEFAULT (0),
    created_at DATETIME2 NOT NULL CONSTRAINT DF_Notifications_created_at DEFAULT (SYSDATETIME()),
    CONSTRAINT FK_Notifications_Users FOREIGN KEY (user_id) REFERENCES dbo.Users(id),
    CONSTRAINT FK_Notifications_Buildings FOREIGN KEY (building_id) REFERENCES dbo.Buildings(id)
  );
END
GO

IF OBJECT_ID(N'dbo.Expenses', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.Expenses (
    id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    building_id INT NOT NULL,
    title NVARCHAR(200) NOT NULL,
    category NVARCHAR(30) NOT NULL
      CHECK (category IN (N'MAINTENANCE', N'ELECTRICITY', N'WATER', N'SALARY', N'OTHER')),
    amount DECIMAL(12,2) NOT NULL CHECK (amount >= 0),
    expense_date DATE NOT NULL,
    description NVARCHAR(500) NULL,
    created_by INT NULL,
    created_at DATETIME2 NOT NULL CONSTRAINT DF_Expenses_created_at DEFAULT (SYSDATETIME()),
    CONSTRAINT FK_Expenses_Buildings FOREIGN KEY (building_id) REFERENCES dbo.Buildings(id),
    CONSTRAINT FK_Expenses_Users FOREIGN KEY (created_by) REFERENCES dbo.Users(id)
  );
END
GO

IF OBJECT_ID(N'dbo.RoomAssets', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.RoomAssets (
    id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    room_id INT NOT NULL,
    name NVARCHAR(150) NOT NULL,
    category NVARCHAR(30) NOT NULL
      CHECK (category IN (N'TV', N'AIR_CONDITIONER', N'FRIDGE', N'FURNITURE', N'OTHER')),
    quantity INT NOT NULL CONSTRAINT DF_RoomAssets_quantity DEFAULT (1) CHECK (quantity >= 1),
    asset_condition NVARCHAR(30) NOT NULL CONSTRAINT DF_RoomAssets_condition DEFAULT (N'GOOD')
      CHECK (asset_condition IN (N'GOOD', N'FAIR', N'DAMAGED')),
    note NVARCHAR(500) NULL,
    created_at DATETIME2 NOT NULL CONSTRAINT DF_RoomAssets_created_at DEFAULT (SYSDATETIME()),
    CONSTRAINT FK_RoomAssets_Rooms FOREIGN KEY (room_id) REFERENCES dbo.Rooms(id)
  );
END
GO

IF OBJECT_ID(N'dbo.PasswordResetTokens', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.PasswordResetTokens (
    id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    user_id INT NOT NULL,
    token_hash NVARCHAR(64) NOT NULL,
    expires_at DATETIME2 NOT NULL,
    used_at DATETIME2 NULL,
    created_at DATETIME2 NOT NULL CONSTRAINT DF_PasswordResetTokens_created_at DEFAULT (SYSDATETIME()),
    CONSTRAINT FK_PasswordResetTokens_Users FOREIGN KEY (user_id) REFERENCES dbo.Users(id)
  );
END
GO

IF NOT EXISTS (
  SELECT 1 FROM sys.indexes
  WHERE name = N'IX_PasswordResetTokens_user_id'
    AND object_id = OBJECT_ID(N'dbo.PasswordResetTokens')
)
BEGIN
  CREATE INDEX IX_PasswordResetTokens_user_id ON dbo.PasswordResetTokens(user_id);
END
GO
