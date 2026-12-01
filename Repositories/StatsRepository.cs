using System.Data;
using Dapper;
using SRBD_Proj_Baranov.Data;
using SRBD_Proj_Baranov.Models;

namespace SRBD_Proj_Baranov.Repositories;

public class StatsRepository(SqlConnectionFactory db)
{
    private static readonly Dictionary<string, string> Metrics = new(StringComparer.OrdinalIgnoreCase)
    {
        ["winRate"] = "s.WinRate",
        ["wins"] = "s.TotalWins",
        ["games"] = "s.TotalGames",
    };

    // Places are ranked before the search filter, so a searched player keeps their real place.
    public async Task<PagedResult<PlayerOverallStats>> GetLeaderboardAsync(LeaderboardQuery q)
    {
        await using var conn = db.Create();
        return await conn.QueryPageAsync<PlayerOverallStats>(
            $"""
            FROM (
                SELECT s.*, RANK() OVER (ORDER BY {Metrics.Pick(q.Sort, "winRate")} DESC) AS Place
                FROM dbo.vw_PlayerOverallStats s
                WHERE s.TotalGames >= @MinGames
            ) r
            WHERE (@Search IS NULL OR r.Username LIKE '%' + @Search + '%')
            """,
            "r.Place, r.TotalGames DESC, r.Username", q, new { q.MinGames, Search = PageQuery.Term(q.Search) });
    }

    public async Task<IEnumerable<PlayerOverallStats>> RecalculateAllAsync()
    {
        await using var conn = db.Create();
        return await conn.QueryAsync<PlayerOverallStats>("dbo.usp_RecalculateAllStats", commandType: CommandType.StoredProcedure);
    }
}
