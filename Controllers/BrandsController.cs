using System.Data;
using Dapper;
using FitnessClubApp.Models;
using Microsoft.AspNetCore.Mvc;

namespace FitnessClubApp.Controllers;

/// <summary>Бренди обладнання.</summary>
[ApiController]
[Route("api/brands")]
public class BrandsController(IDbConnection db) : ControllerBase
{
    // GET /api/brands
    [HttpGet]
    public Task<IEnumerable<Brand>> GetBrands() =>
        db.QueryAsync<Brand>("SELECT BrandID, BrandName, Country FROM dbo.EquipmentBrands ORDER BY BrandID");

    // POST /api/brands - додати бренд
    [HttpPost]
    public async Task<IActionResult> AddBrand(BrandData brand)
    {
        await db.ExecuteAsync(
            "INSERT INTO dbo.EquipmentBrands (BrandName, Country) VALUES (@BrandName, @Country)", brand);

        return StatusCode(StatusCodes.Status201Created);
    }

    // PUT /api/brands/1 - змінити бренд
    [HttpPut("{id:int}")]
    public async Task<IActionResult> UpdateBrand(int id, BrandData brand)
    {
        var rows = await db.ExecuteAsync(
            "UPDATE dbo.EquipmentBrands SET BrandName = @BrandName, Country = @Country WHERE BrandID = @id",
            new { id, brand.BrandName, brand.Country });

        return rows == 0
            ? Problem(statusCode: StatusCodes.Status404NotFound, detail: "Такого бренду не існує.")
            : NoContent();
    }
}
