using System.Data;
using Dapper;
using SRBD_Proj_Baranov.Data;
using SRBD_Proj_Baranov.Models;

namespace SRBD_Proj_Baranov.Repositories;

public class GamesRepository(SqlConnectionFactory db)
{
    private static readonly Dictionary<string, string> Sorts = new(StringComparer.OrdinalIgnoreCase)
    {
        ["name"] = "g.Name",
        ["popular"] = "g.SessionCount DESC, g.Name",
        ["recent"] = "g.LastPlayedAt DESC, g.Name",
    };

    public async Task<PagedResult<GameWithStats>> GetPageAsync(GameQuery q)
    {
        await using var conn = db.Create();
        return await conn.QueryPageAsync<GameWithStats>(
            """
            FROM (
                SELECT g.GameId, g.Name, g.MinPlayers, g.MaxPlayers, g.Description,
                       COUNT(gs.SessionId) AS SessionCount, MAX(gs.PlayedAt) AS LastPlayedAt
                FROM dbo.Games g
                LEFT JOIN dbo.Sessions gs ON gs.GameId = g.GameId
                GROUP BY g.GameId, g.Name, g.MinPlayers, g.MaxPlayers, g.Description
            ) g
            WHERE (@Search IS NULL OR g.Name LIKE '%' + @Search + '%' OR g.Description LIKE '%' + @Search + '%')
              AND (@Players IS NULL OR (g.MaxPlayers >= @Players AND (@Players >= 6 OR g.MinPlayers <= @Players)))
            """,
            Sorts.Pick(q.Sort, "name"), q, new { Search = PageQuery.Term(q.Search), q.Players });
    }

    public async Task<IEnumerable<Game>> GetLookupAsync()
    {
        await using var conn = db.Create();
        return await conn.QueryAsync<Game>("SELECT * FROM dbo.Games ORDER BY Name");
    }

    public async Task<Game?> GetByIdAsync(int id)
    {
        await using var conn = db.Create();
        return await conn.QuerySingleOrDefaultAsync<Game>("SELECT * FROM dbo.Games WHERE GameId = @id", new { id });
    }

    public async Task<Game> CreateAsync(GameRequest request)
    {
        await using var conn = db.Create();
        return await conn.QuerySingleAsync<Game>(
            """
            INSERT INTO dbo.Games (Name, MinPlayers, MaxPlayers, Description)
            OUTPUT INSERTED.*
            VALUES (@Name, @MinPlayers, @MaxPlayers, @Description)
            """, request);
    }

    public async Task<Game?> UpdateAsync(int id, GameRequest request)
    {
        await using var conn = db.Create();
        return await conn.QuerySingleOrDefaultAsync<Game>(
            """
            UPDATE dbo.Games
            SET Name = @Name, MinPlayers = @MinPlayers, MaxPlayers = @MaxPlayers, Description = @Description
            OUTPUT INSERTED.*
            WHERE GameId = @id
            """,
            new { id, request.Name, request.MinPlayers, request.MaxPlayers, request.Description });
    }

    public async Task DeleteAsync(int id)
    {
        await using var conn = db.Create();
        await conn.ExecuteAsync("dbo.usp_DeleteGame", new { GameId = id }, commandType: CommandType.StoredProcedure);
    }

    public async Task<IEnumerable<LeaderboardEntry>> GetLeaderboardAsync(int id)
    {
        await using var conn = db.Create();
        return await conn.QueryAsync<LeaderboardEntry>(
            "SELECT * FROM dbo.fn_GetGameLeaderboard(@id) ORDER BY Place, Username", new { id });
    }
}
