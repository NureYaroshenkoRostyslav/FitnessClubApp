USE FitnessClubDB;
GO
-- Якщо бази немає, решта скрипта не виконується
IF DB_NAME() <> N'FitnessClubDB' SET NOEXEC ON;
GO
-- Нова процедура для ЛБ 3: додає продаж і генерує користувацькі помилки
IF OBJECT_ID(N'dbo.usp_AddServiceSale', N'P') IS NOT NULL
    DROP PROCEDURE dbo.usp_AddServiceSale;
GO
CREATE PROCEDURE dbo.usp_AddServiceSale
    @CheckNo   INT,
    @ServiceID INT,
    @SaleDate  DATE,
    @Quantity  INT
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @Slots INT, @Message NVARCHAR(200);

    SELECT @Slots = AvailableSlots
    FROM dbo.FitnessServices
    WHERE ServiceID = @ServiceID;

    IF @Slots IS NULL
        THROW 50001, N'Такої послуги не існує.', 1;

    IF @Quantity <= 0
        THROW 50002, N'Кількість має бути більшою за нуль.', 1;

    IF @Quantity > @Slots
    BEGIN
        SET @Message = N'Недостатньо місць: замовлено ' + CAST(@Quantity AS NVARCHAR(10))
                     + N', доступно ' + CAST(@Slots AS NVARCHAR(10)) + N'.';
        THROW 50003, @Message, 1;
    END;

    IF EXISTS (SELECT 1 FROM dbo.ServiceSales WHERE CheckNo = @CheckNo)
        THROW 50005, N'Чек з таким номером уже існує.', 1;

    INSERT INTO dbo.ServiceSales (CheckNo, ServiceID, SaleDate, Quantity)
    VALUES (@CheckNo, @ServiceID, @SaleDate, @Quantity);
END;
GO
SET NOEXEC OFF;
GO
