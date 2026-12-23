using System.Data;
using Dapper;
using FitnessClubApp.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;

namespace FitnessClubApp.Controllers;

/// <summary>Зони клубу.</summary>
[ApiController]
[Route("api/zones")]
public class ZonesController(IDbConnection db) : ControllerBase
{
    // GET /api/zones
    [HttpGet]
    public Task<IEnumerable<Zone>> GetZones() =>
        db.QueryAsync<Zone>("SELECT ZoneID, ZoneName, Description FROM dbo.Zones ORDER BY ZoneID");

    // POST /api/zones - додати зону
    [HttpPost]
    public async Task<IActionResult> AddZone(ZoneData zone)
    {
        await db.ExecuteAsync(
            "INSERT INTO dbo.Zones (ZoneName, Description) VALUES (@ZoneName, @Description)", zone);

        return StatusCode(StatusCodes.Status201Created);
    }

    // PUT /api/zones/1 - змінити зону
    [HttpPut("{id:int}")]
    public async Task<IActionResult> UpdateZone(int id, ZoneData zone)
    {
        var rows = await db.ExecuteAsync(
            "UPDATE dbo.Zones SET ZoneName = @ZoneName, Description = @Description WHERE ZoneID = @id",
            new { id, zone.ZoneName, zone.Description });

        return rows == 0
            ? Problem(statusCode: StatusCodes.Status404NotFound, detail: "Такої зони не існує.")
            : NoContent();
    }

    // DELETE /api/zones/1 - видалити зону.
    // Зовнішній ключ не дозволяє видалити зону, яку використовують (помилка SQL Server 547)
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> DeleteZone(int id)
    {
        try
        {
            var rows = await db.ExecuteAsync("DELETE FROM dbo.Zones WHERE ZoneID = @id", new { id });

            return rows == 0
                ? Problem(statusCode: StatusCodes.Status404NotFound, detail: "Такої зони не існує.")
                : NoContent();
        }
        catch (SqlException e) when (e.Number == 547)
        {
            return Problem(statusCode: StatusCodes.Status409Conflict,
                detail: "Зону не можна видалити: її використовують послуги або тренери.");
        }
    }
}
