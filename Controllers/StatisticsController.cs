using System.ComponentModel.DataAnnotations;
using System.Data;
using Dapper;
using Microsoft.AspNetCore.Mvc;

namespace FitnessClubApp.Controllers;

/// <summary>Пункт 3: виклик скалярної та табличної функцій з ЛБ 1.</summary>
[ApiController]
[Route("api/statistics")]
public class StatisticsController(IDbConnection db) : ControllerBase
{
    // Скалярна функція повертає одне значення.
    // GET /api/statistics/cheapest-cost?date=2026-03-02
    [HttpGet("cheapest-cost")]
    public async Task<IActionResult> GetCheapestCost([Required] DateOnly date)
    {
        var cost = await db.ExecuteScalarAsync<decimal?>(
            "SELECT dbo.GetCheapestServiceCostByData1(@date)", new { date });

        return Ok(new { cost });
    }

    // Таблична функція повертає набір рядків.
    // GET /api/statistics/cheapest-services?date=2026-03-02&zoneId=1
    [HttpGet("cheapest-services")]
    public Task<IEnumerable<string>> GetCheapestServices([Required] DateOnly date, [Required] int zoneId) =>
        db.QueryAsync<string>(
            "SELECT ServiceName FROM dbo.fn_GetCheapestServiceByDateAndZone(@date, @zoneId)",
            new { date, zoneId });
}
