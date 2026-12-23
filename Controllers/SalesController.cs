using System.Data;
using Dapper;
using FitnessClubApp.Models;
using Microsoft.AspNetCore.Mvc;

namespace FitnessClubApp.Controllers;

/// <summary>Пункти 2 і 4: виклик збережених процедур і помилки з них.</summary>
[ApiController]
[Route("api/sales")]
public class SalesController(IDbConnection db) : ControllerBase
{
    // POST /api/sales - додати продаж.
    // Якщо процедура згенерує помилку (THROW), її обробить SqlExceptionHandler.
    [HttpPost]
    public async Task<IActionResult> AddSale(NewSale sale)
    {
        await db.ExecuteAsync("dbo.usp_AddServiceSale",
            new { sale.CheckNo, sale.ServiceId, sale.SaleDate, sale.Quantity },
            commandType: CommandType.StoredProcedure);

        return StatusCode(StatusCodes.Status201Created);
    }

    // PUT /api/sales/1 - змінити продаж. Процедура робить ті самі перевірки, що й під час додавання
    [HttpPut("{id:int}")]
    public async Task<IActionResult> UpdateSale(int id, SaleData sale)
    {
        await db.ExecuteAsync("dbo.usp_UpdateServiceSale",
            new { SaleID = id, sale.CheckNo, sale.SaleDate, sale.Quantity },
            commandType: CommandType.StoredProcedure);

        return NoContent();
    }

    // DELETE /api/sales?brandName=Eleiko - видалити продажі послуг бренду (ЛБ 1)
    [HttpDelete]
    public async Task<IActionResult> DeleteSalesByBrand(string brandName)
    {
        await db.ExecuteAsync("dbo.usp_DeleteSalesByBrand",
            new { BrandName = brandName },
            commandType: CommandType.StoredProcedure);

        return NoContent();
    }
}
