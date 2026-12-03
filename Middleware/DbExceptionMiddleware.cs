using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;

namespace SRBD_Proj_Baranov.Middleware;

public class DbExceptionMiddleware(RequestDelegate next, ILogger<DbExceptionMiddleware> logger, IHostEnvironment env)
{
    public async Task InvokeAsync(HttpContext context)
    {
        try
        {
            await next(context);
        }
        catch (SqlException ex)
        {
            var (status, title, detail) = MapSqlException(ex);
            if (status >= 500)
                logger.LogError(ex, "Database error {Number}", ex.Number);
            else
                logger.LogWarning("Database error {Number}: {Message}", ex.Number, ex.Message);

            await WriteProblem(context, status, title, detail, ex.Number);
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Unhandled exception");
            await WriteProblem(context, StatusCodes.Status500InternalServerError, "Помилка сервера",
                env.IsDevelopment() ? ex.Message : "Сталася неочікувана помилка.", null);
        }
    }

    private (int Status, string Title, string Detail) MapSqlException(SqlException ex) => ex.Number switch
    {
        50020 => (StatusCodes.Status403Forbidden, "Заборонено", ex.Message),
        50001 or 50002 or 50004 => (StatusCodes.Status404NotFound, "Не знайдено", ex.Message),
        50015 or 50017 or 50018 => (StatusCodes.Status409Conflict, "Конфлікт", ex.Message),
        >= 50000 and < 50100 => (StatusCodes.Status400BadRequest, "Порушено правило", ex.Message),
        2627 or 2601 => (StatusCodes.Status409Conflict, "Дублікат", "Такий запис уже існує."),
        547 => (StatusCodes.Status409Conflict, "Порушено обмеження",
            ex.Message.Contains("REFERENCE", StringComparison.OrdinalIgnoreCase)
                ? "Запис пов’язаний з іншими даними або посилається на неіснуючий запис."
                : "Дані порушують обмеження бази даних."),
        _ => (StatusCodes.Status500InternalServerError, "Помилка бази даних",
            env.IsDevelopment() ? ex.Message : "Сталася помилка бази даних.")
    };

    private static async Task WriteProblem(HttpContext context, int status, string title, string detail, int? sqlNumber)
    {
        if (context.Response.HasStarted)
            return;

        var problem = new ProblemDetails
        {
            Status = status,
            Title = title,
            Detail = detail,
            Instance = context.Request.Path
        };
        if (sqlNumber is not null)
            problem.Extensions["sqlErrorNumber"] = sqlNumber;

        context.Response.Clear();
        context.Response.StatusCode = status;
        await context.Response.WriteAsJsonAsync(problem, (System.Text.Json.JsonSerializerOptions?)null, "application/problem+json");
    }
}
