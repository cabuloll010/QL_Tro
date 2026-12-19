USE QuanLyNhaTroDB;
GO

IF NOT EXISTS (SELECT 1 FROM dbo.Users WHERE username = N'admin')
BEGIN
  INSERT INTO dbo.Users (username, password_hash, full_name, phone, email, role, is_active)
  VALUES (N'admin', N'$2b$10$UDDYuEY9gBlwGRZe2Fl9..ef9jH.jdToYxjczq6erA1uUd1o.H4Re', N'Quản trị viên', N'0900000001', N'admin@quanlynhatro.local', N'ADMIN', 1);
END
GO

IF NOT EXISTS (SELECT 1 FROM dbo.Users WHERE username = N'landlord')
BEGIN
  INSERT INTO dbo.Users (username, password_hash, full_name, phone, email, role, is_active)
  VALUES (N'landlord', N'$2b$10$EdpeBz5rMAZ0iMezgM/M2uHjHJmTvBUhlXAAFGBfEYL7RBcN7g/2m', N'Chủ nhà mẫu', N'0900000002', N'landlord@quanlynhatro.local', N'LANDLORD', 1);
END
GO

IF NOT EXISTS (SELECT 1 FROM dbo.Users WHERE username = N'tenant')
BEGIN
  INSERT INTO dbo.Users (username, password_hash, full_name, phone, email, role, is_active)
  VALUES (N'tenant', N'$2b$10$KtC4Nx60bdiR7RwlJ3gxE.t11jQtCOKvW5c08lUAovTveCaSyQdu2', N'Người thuê mẫu', N'0900000003', N'tenant@quanlynhatro.local', N'TENANT', 1);
END
GO

DECLARE @landlordId INT;
SELECT @landlordId = id FROM dbo.Users WHERE username = N'landlord';

DECLARE @buildingId INT;
SELECT @buildingId = id FROM dbo.Buildings WHERE name = N'Nhà trọ Hòa Bình' AND owner_id = @landlordId;

IF @buildingId IS NULL
BEGIN
  INSERT INTO dbo.Buildings (name, address, owner_id, total_floors)
  VALUES (N'Nhà trọ Hòa Bình', N'123 Đường Nguyễn Văn Cừ, Quận 5, TP.HCM', @landlordId, 2);
  SET @buildingId = SCOPE_IDENTITY();
END
GO

DECLARE @buildingId INT;
SELECT @buildingId = id FROM dbo.Buildings WHERE name = N'Nhà trọ Hòa Bình';

IF @buildingId IS NOT NULL
BEGIN
  IF NOT EXISTS (SELECT 1 FROM dbo.Rooms WHERE building_id = @buildingId AND room_code = N'A101')
  BEGIN
    INSERT INTO dbo.Rooms (building_id, floor, room_code, price, area, max_occupants, status, description)
    VALUES (@buildingId, 1, N'A101', 2500000, 20, 2, N'AVAILABLE', N'Phòng tầng 1, có ban công');
  END

  IF NOT EXISTS (SELECT 1 FROM dbo.Rooms WHERE building_id = @buildingId AND room_code = N'A102')
  BEGIN
    INSERT INTO dbo.Rooms (building_id, floor, room_code, price, area, max_occupants, status, description)
    VALUES (@buildingId, 1, N'A102', 2500000, 20, 2, N'AVAILABLE', N'Phòng tầng 1, gần lối vào');
  END

  IF NOT EXISTS (SELECT 1 FROM dbo.Rooms WHERE building_id = @buildingId AND room_code = N'A103')
  BEGIN
    INSERT INTO dbo.Rooms (building_id, floor, room_code, price, area, max_occupants, status, description)
    VALUES (@buildingId, 1, N'A103', 2800000, 22, 2, N'MAINTENANCE', N'Đang sửa chữa điều hòa');
  END

  IF NOT EXISTS (SELECT 1 FROM dbo.Rooms WHERE building_id = @buildingId AND room_code = N'B201')
  BEGIN
    INSERT INTO dbo.Rooms (building_id, floor, room_code, price, area, max_occupants, status, description)
    VALUES (@buildingId, 2, N'B201', 3000000, 25, 3, N'AVAILABLE', N'Phòng tầng 2, rộng, có cửa sổ lớn');
  END
END
GO
