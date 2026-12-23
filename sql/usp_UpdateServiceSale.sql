USE FitnessClubDB;
GO
-- Якщо бази немає, решта скрипта не виконується
IF DB_NAME() <> N'FitnessClubDB' SET NOEXEC ON;
GO
IF OBJECT_ID(N'dbo.usp_UpdateServiceSale', N'P') IS NOT NULL
    DROP PROCEDURE dbo.usp_UpdateServiceSale;
GO
-- Змінює продаж. Якщо дані неправильні, генерує користувацьку помилку
CREATE PROCEDURE dbo.usp_UpdateServiceSale
    @SaleID   INT,
    @CheckNo  INT,
    @SaleDate DATE,
    @Quantity INT
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @Slots INT, @Message NVARCHAR(200);

    SELECT @Slots = fs.AvailableSlots
    FROM dbo.ServiceSales ss
    JOIN dbo.FitnessServices fs ON fs.ServiceID = ss.ServiceID
    WHERE ss.SaleID = @SaleID;

    IF @Slots IS NULL
        THROW 50004, N'Такого продажу не існує.', 1;

    IF @Quantity <= 0
        THROW 50002, N'Кількість має бути більшою за нуль.', 1;

    IF @Quantity > @Slots
    BEGIN
        SET @Message = N'Недостатньо місць: замовлено ' + CAST(@Quantity AS NVARCHAR(10))
                     + N', доступно ' + CAST(@Slots AS NVARCHAR(10)) + N'.';
        THROW 50003, @Message, 1;
    END;

    -- Перевіряємо номер чека, лише якщо його змінили
    IF @CheckNo <> (SELECT CheckNo FROM dbo.ServiceSales WHERE SaleID = @SaleID)
       AND EXISTS (SELECT 1 FROM dbo.ServiceSales WHERE CheckNo = @CheckNo)
        THROW 50005, N'Чек з таким номером уже існує.', 1;

    UPDATE dbo.ServiceSales
    SET CheckNo = @CheckNo, SaleDate = @SaleDate, Quantity = @Quantity
    WHERE SaleID = @SaleID;
END;
GO
SET NOEXEC OFF;
GO
