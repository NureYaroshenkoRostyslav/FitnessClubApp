using System.Data;
using Dapper;
using FitnessClubApp.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;

namespace FitnessClubApp.Controllers;

/// <summary>Пункт 1: послуги та їхні продажі з пов'язаних таблиць.</summary>
[ApiController]
[Route("api/services")]
public class ServicesController(IDbConnection db) : ControllerBase
{
    private const string SelectServices = """
        SELECT fs.ServiceID, fs.ServiceName, fs.Cost, fs.AvailableSlots, fs.Description,
               fs.BrandID, eb.BrandName, fs.ZoneID, z.ZoneName
        FROM dbo.FitnessServices fs
        LEFT JOIN dbo.EquipmentBrands eb ON eb.BrandID = fs.BrandID
        LEFT JOIN dbo.Zones z ON z.ZoneID = fs.ZoneID
        """;

    // GET /api/services
    [HttpGet]
    public Task<IEnumerable<Service>> GetServices() =>
        db.QueryAsync<Service>(SelectServices + " ORDER BY fs.ServiceID");

    // GET /api/services/1 - послуга та всі її продажі
    [HttpGet("{id:int}")]
    public async Task<ActionResult<ServiceDetails>> GetService(int id)
    {
        var service = await db.QuerySingleOrDefaultAsync<ServiceDetails>(
            SelectServices + " WHERE fs.ServiceID = @id", new { id });

        if (service is null)
            return ServiceNotFound();

        var sales = await db.QueryAsync<Sale>("""
            SELECT ss.SaleID, ss.CheckNo, ss.SaleDate, ss.Quantity,
                   ss.Quantity * fs.Cost AS Total
            FROM dbo.ServiceSales ss
            JOIN dbo.FitnessServices fs ON fs.ServiceID = ss.ServiceID
            WHERE ss.ServiceID = @id
            ORDER BY ss.SaleDate, ss.SaleID
            """, new { id });

        service.Sales = sales.ToList();
        return service;
    }

    // POST /api/services - додати послугу
    [HttpPost]
    public async Task<IActionResult> AddService(ServiceData service)
    {
        await db.ExecuteAsync("""
            INSERT INTO dbo.FitnessServices (ServiceName, Cost, AvailableSlots, BrandID, ZoneID, Description)
            VALUES (@ServiceName, @Cost, @AvailableSlots, @BrandId, @ZoneId, @Description)
            """, service);

        return StatusCode(StatusCodes.Status201Created);
    }

    // PUT /api/services/1 - змінити послугу
    [HttpPut("{id:int}")]
    public async Task<IActionResult> UpdateService(int id, ServiceData service)
    {
        var rows = await db.ExecuteAsync("""
            UPDATE dbo.FitnessServices
            SET ServiceName = @ServiceName, Cost = @Cost, AvailableSlots = @AvailableSlots,
                BrandID = @BrandId, ZoneID = @ZoneId, Description = @Description
            WHERE ServiceID = @id
            """,
            new
            {
                id, service.ServiceName, service.Cost, service.AvailableSlots,
                service.BrandId, service.ZoneId, service.Description
            });

        return rows == 0 ? ServiceNotFound() : NoContent();
    }

    // DELETE /api/services/1 - видалити послугу.
    // Якщо за послугою є продажі, зовнішній ключ не дає її видалити (помилка SQL Server 547)
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> DeleteService(int id)
    {
        try
        {
            var rows = await db.ExecuteAsync("DELETE FROM dbo.FitnessServices WHERE ServiceID = @id", new { id });

            return rows == 0 ? ServiceNotFound() : NoContent();
        }
        catch (SqlException e) when (e.Number == 547)
        {
            return Problem(statusCode: StatusCodes.Status409Conflict,
                detail: "Послугу не можна видалити: за нею є продажі.");
        }
    }

    private ObjectResult ServiceNotFound() =>
        Problem(statusCode: StatusCodes.Status404NotFound, detail: "Такої послуги не існує.");
}
