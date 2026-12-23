-- Створює базу FitnessClubDB з нуля (потрібно, лише якщо бази ще немає).
-- Після цього скрипта виконайте usp_AddServiceSale.sql та usp_UpdateServiceSale.sql
CREATE DATABASE FitnessClubDB;
GO
-- Якщо базу не створено (наприклад, вона вже є), решта скрипта не виконується
IF @@ERROR <> 0 SET NOEXEC ON;
GO
USE FitnessClubDB;
GO
CREATE TABLE dbo.EquipmentBrands (
    BrandID   INT IDENTITY(1,1) PRIMARY KEY,
    BrandName NVARCHAR(50) NOT NULL,
    Country   NVARCHAR(30) NULL
);
CREATE TABLE dbo.Zones (
    ZoneID      INT IDENTITY(1,1) PRIMARY KEY,
    ZoneName    NVARCHAR(50)  NOT NULL,
    Description NVARCHAR(100) NULL
);
CREATE TABLE dbo.FitnessServices (
    ServiceID      INT IDENTITY(1,1) PRIMARY KEY,
    ServiceName    NVARCHAR(100) NOT NULL,
    Cost           DECIMAL(10,2) NOT NULL,
    AvailableSlots INT NOT NULL,
    BrandID        INT NULL REFERENCES dbo.EquipmentBrands(BrandID),
    ZoneID         INT NULL REFERENCES dbo.Zones(ZoneID),
    Description    NVARCHAR(250) NULL
);
CREATE TABLE dbo.ServiceSales (
    SaleID    INT IDENTITY(1,1) PRIMARY KEY,
    CheckNo   INT  NOT NULL,
    ServiceID INT  NULL REFERENCES dbo.FitnessServices(ServiceID),
    SaleDate  DATE NOT NULL,
    Quantity  INT  NOT NULL
);
GO
INSERT INTO dbo.EquipmentBrands (BrandName, Country) VALUES
(N'Technogym', N'Італія'), (N'LifeFitness', N'США'), (N'Eleiko', N'Швеція');

INSERT INTO dbo.Zones (ZoneName, Description) VALUES
(N'Кардіо зона', N'Тренажери для бігу та кардіо навантажень'),
(N'Силова зона', N'Зона вільних ваг та силових тренажерів'),
(N'Басейн',      N'Аква-зона та плавання');

INSERT INTO dbo.FitnessServices (ServiceName, Cost, AvailableSlots, BrandID, ZoneID, Description) VALUES
(N'Разове тренування Біг',             150, 50, 1, 1, N'Тренування на біговій доріжці'),
(N'Разове тренування Степ',            150, 30, 2, 1, N'Тренування на степері'),
(N'Персональне тренування з тренером', 500, 10, 3, 2, N'Силове тренування'),
(N'Разове плавання',                   250, 20, 1, 3, N'Відвідування басейну');

INSERT INTO dbo.ServiceSales (CheckNo, ServiceID, SaleDate, Quantity) VALUES
(5001, 1, '20260301', 1), (5002, 4, '20260301', 1), (5003, 1, '20260302', 1),
(5004, 2, '20260302', 1), (5005, 3, '20260302', 1), (6001, 1, '20260303', 3),
(6002, 2, '20260303', 2), (6003, 3, '20260304', 2), (6004, 4, '20260304', 2);
GO
-- Скалярна функція з ЛБ 1
CREATE FUNCTION dbo.GetCheapestServiceCostByData1
(
 @InputData DATE
 )
 RETURNS DECIMAL(10,2)
 AS
 BEGIN
  DECLARE @MinCost DECIMAL(10,2)
  SELECT @MinCost = MIN(fs.Cost)
  FROM ServiceSales ss
  INNER JOIN FitnessServices fs ON ss.ServiceID = fs.ServiceID 
  WHERE ss.SaleDate = @InputData 

  RETURN @MinCost
  END
GO
-- Таблична функція з ЛБ 1
CREATE FUNCTION dbo.fn_GetCheapestServiceByDateAndZone
(
    @InputDate DATE,
    @ZoneID INT
)
RETURNS @ResultTable TABLE 
(
    ServiceName NVARCHAR(100)
)
AS
BEGIN
    DECLARE @MinCost DECIMAL(10,2);

    SELECT @MinCost = MIN(fs.Cost)
    FROM ServiceSales ss
    INNER JOIN FitnessServices fs ON ss.ServiceID = fs.ServiceID
    WHERE ss.SaleDate = @InputDate AND fs.ZoneID = @ZoneID;

    IF @MinCost IS NULL
    BEGIN
        INSERT INTO @ResultTable (ServiceName)
        VALUES (N'Товари не були реалізовані у ' + CAST(@InputDate AS NVARCHAR(20)));
    END
    ELSE
    BEGIN
        INSERT INTO @ResultTable (ServiceName)
        SELECT DISTINCT fs.ServiceName
        FROM ServiceSales ss
        INNER JOIN FitnessServices fs ON ss.ServiceID = fs.ServiceID
        WHERE ss.SaleDate = @InputDate 
          AND fs.ZoneID = @ZoneID 
          AND fs.Cost = @MinCost;
    END

    RETURN;
END;
GO
-- Процедура з ЛБ 1
CREATE PROCEDURE [dbo].[usp_DeleteSalesByBrand]
    @BrandName NVARCHAR(50)
AS
BEGIN
    SET NOCOUNT ON;

    -- Видалення всіх продажів товарів вказаного бренду
    DELETE ss
    FROM ServiceSales ss
    INNER JOIN FitnessServices fs ON ss.ServiceID = fs.ServiceID
    INNER JOIN EquipmentBrands eb ON fs.BrandID = eb.BrandID
    WHERE eb.BrandName = @BrandName;

    -- Оновлення опису товарів цього бренду 
    UPDATE fs
    SET fs.Description = ISNULL(fs.Description + N' ', N'') + N'Інформацію про продажі видалено'
    FROM FitnessServices fs
    INNER JOIN EquipmentBrands eb ON fs.BrandID = eb.BrandID
    WHERE eb.BrandName = @BrandName 
      AND (fs.Description NOT LIKE N'%Інформацію про продажі видалено%' OR fs.Description IS NULL);
END;
GO
SET NOEXEC OFF;
GO
