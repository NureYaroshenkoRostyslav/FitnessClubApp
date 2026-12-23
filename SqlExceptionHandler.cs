using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;

namespace FitnessClubApp;

/// <summary>Перехоплює винятки, які виникли на боці SQL Server.</summary>
public class SqlExceptionHandler : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(
        HttpContext context, Exception exception, CancellationToken cancellationToken)
    {
        if (exception is not SqlException sql)
            return false;

        // Номери від 50000 мають користувацькі помилки (THROW / RAISERROR).
        // Їхній текст написаний для користувача, тому його можна показати.
        var isUserError = sql.Number >= 50000;

        var problem = new ProblemDetails
        {
            Status = isUserError ? StatusCodes.Status400BadRequest
                                 : StatusCodes.Status500InternalServerError,
            Title = isUserError ? "Помилка з бази даних" : "Внутрішня помилка сервера",
            Detail = isUserError ? sql.Message : "Не вдалося виконати запит до бази даних."
        };

        if (isUserError)
        {
            problem.Extensions["sqlErrorNumber"] = sql.Number;
            problem.Extensions["procedure"] = sql.Procedure;
        }

        context.Response.StatusCode = problem.Status.Value;
        await context.Response.WriteAsJsonAsync(problem, cancellationToken);
        return true;
    }
}
