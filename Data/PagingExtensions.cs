using System.Data;
using Dapper;
using SRBD_Proj_Baranov.Models;

namespace SRBD_Proj_Baranov.Data;

public static class PagingExtensions
{
    /// <param name="from">FROM ... [WHERE ...] part shared by the count and the page query.</param>
    /// <param name="orderBy">Must be a trusted constant (never user input).</param>
    public static async Task<PagedResult<T>> QueryPageAsync<T>(
        this IDbConnection conn, string from, string orderBy, PageQuery page, object? args = null, string select = "*")
    {
        var p = new DynamicParameters(args);
        p.Add("Skip", (page.Page - 1) * page.PageSize);
        p.Add("Take", page.PageSize);

        await using var multi = await conn.QueryMultipleAsync(
            $"""
            SELECT COUNT(*) {from};
            SELECT {select} {from}
            ORDER BY {orderBy}
            OFFSET @Skip ROWS FETCH NEXT @Take ROWS ONLY;
            """, p);

        var total = await multi.ReadSingleAsync<int>();
        var items = (await multi.ReadAsync<T>()).AsList();
        return new PagedResult<T>(items, total, page.Page, page.PageSize);
    }

    public static string Pick(this IReadOnlyDictionary<string, string> sorts, string? key, string fallback) =>
        key is not null && sorts.TryGetValue(key, out var clause) ? clause : sorts[fallback];
}
