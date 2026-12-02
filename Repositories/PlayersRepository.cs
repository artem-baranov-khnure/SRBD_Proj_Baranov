using System.Data;
using Dapper;
using SRBD_Proj_Baranov.Data;
using SRBD_Proj_Baranov.Models;

namespace SRBD_Proj_Baranov.Repositories;

public class PlayersRepository(SqlConnectionFactory db)
{
    private const string SelectPlayers =
        """
        SELECT p.PlayerId, u.Username, u.CreatedAt, p.GamesPlayed, p.Wins, p.WinRate
        FROM dbo.Players p
        JOIN dbo.AppUsers u ON u.PlayerId = p.PlayerId
        """;

    private static readonly Dictionary<string, string> Sorts = new(StringComparer.OrdinalIgnoreCase)
    {
        ["name"] = "u.Username",
        ["winRate"] = "p.WinRate DESC, p.GamesPlayed DESC, u.Username",
        ["wins"] = "p.Wins DESC, u.Username",
        ["games"] = "p.GamesPlayed DESC, u.Username",
    };

    public async Task<PagedResult<Player>> GetPageAsync(PlayerQuery q)
    {
        await using var conn = db.Create();
        return await conn.QueryPageAsync<Player>(
            """
            FROM dbo.Players p
            JOIN dbo.AppUsers u ON u.PlayerId = p.PlayerId
            WHERE (@Search IS NULL OR u.Username LIKE '%' + @Search + '%')
              AND p.PlayerId NOT IN @Exclude
            """,
            Sorts.Pick(q.Sort, "name"), q, new { Search = PageQuery.Term(q.Search), q.Exclude },
            "p.PlayerId, u.Username, u.CreatedAt, p.GamesPlayed, p.Wins, p.WinRate");
    }

    public async Task<Player?> GetByIdAsync(int id)
    {
        await using var conn = db.Create();
        return await conn.QuerySingleOrDefaultAsync<Player>($"{SelectPlayers} WHERE p.PlayerId = @id", new { id });
    }

    public async Task<Player?> UpdateAsync(int id, PlayerRequest request)
    {
        await using var conn = db.Create();
        await conn.ExecuteAsync("UPDATE dbo.AppUsers SET Username = @Username WHERE PlayerId = @id", new { id, request.Username });
        return await GetByIdAsync(id);
    }

    public async Task DeleteAsync(int id)
    {
        await using var conn = db.Create();
        await conn.ExecuteAsync("dbo.usp_DeletePlayer", new { PlayerId = id }, commandType: CommandType.StoredProcedure);
    }

    public async Task<Game?> GetMostWonGameAsync(int id)
    {
        await using var conn = db.Create();
        return await conn.QuerySingleOrDefaultAsync<Game>(
            "SELECT * FROM dbo.Games WHERE GameId = dbo.fn_GetPlayerMostWonGameId(@id)", new { id });
    }

    public async Task<PagedResult<PlayerHistoryItem>> GetHistoryAsync(int id, HistoryQuery q)
    {
        await using var conn = db.Create();
        return await conn.QueryPageAsync<PlayerHistoryItem>(
            """
            FROM dbo.fn_GetPlayerHistory(@id) h
            WHERE (@GameId IS NULL OR h.GameId = @GameId)
              AND (@Result IS NULL OR @Result = 'all'
                   OR (@Result = 'won' AND h.IsWinner = 1)
                   OR (@Result = 'lost' AND h.SessionStatus = 'Finished' AND h.IsWinner = 0)
                   OR (@Result = 'open' AND h.SessionStatus = 'InProgress')
                   OR (@Result = 'planned' AND h.SessionStatus = 'Planned'))
            """,
            "h.PlayedAt DESC, h.SessionId DESC", q, new { id, q.GameId, Result = PageQuery.Term(q.Result) });
    }

    public async Task<IEnumerable<Game>> GetPlayedGamesAsync(int id)
    {
        await using var conn = db.Create();
        return await conn.QueryAsync<Game>(
            "SELECT g.* FROM dbo.Games g WHERE g.GameId IN (SELECT GameId FROM dbo.fn_GetPlayerHistory(@id)) ORDER BY g.Name",
            new { id });
    }

    public async Task<decimal> GetWinRateAsync(int id, int? gameId)
    {
        await using var conn = db.Create();
        return await conn.ExecuteScalarAsync<decimal>("SELECT dbo.fn_GetPlayerWinRate(@id, @gameId)", new { id, gameId });
    }
}
