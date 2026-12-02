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
            await WriteProblem(context, StatusCodes.Status500InternalServerError, "Internal server error",
                env.IsDevelopment() ? ex.Message : "An unexpected error occurred.", null);
        }
    }

    private (int Status, string Title, string Detail) MapSqlException(SqlException ex) => ex.Number switch
    {
        50020 => (StatusCodes.Status403Forbidden, "Not allowed", ex.Message),
        50001 or 50002 or 50004 => (StatusCodes.Status404NotFound, "Not found", ex.Message),
        50015 or 50017 or 50018 => (StatusCodes.Status409Conflict, "Conflict", ex.Message),
        >= 50000 and < 50100 => (StatusCodes.Status400BadRequest, "Business rule violation", ex.Message),
        2627 or 2601 => (StatusCodes.Status409Conflict, "Duplicate value", "A record with the same unique value already exists."),
        547 => (StatusCodes.Status409Conflict, "Constraint violation",
            ex.Message.Contains("REFERENCE", StringComparison.OrdinalIgnoreCase)
                ? "The record is referenced by other data or references a missing record."
                : "The data violates a database constraint."),
        _ => (StatusCodes.Status500InternalServerError, "Database error",
            env.IsDevelopment() ? ex.Message : "A database error occurred.")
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
