using Dapper;
using SRBD_Proj_Baranov.Data;
using SRBD_Proj_Baranov.Models;

namespace SRBD_Proj_Baranov.Repositories;

public class GamesRepository(SqlConnectionFactory db)
{
    public async Task<IEnumerable<GameWithStats>> GetAllAsync()
    {
        await using var conn = db.Create();
        return await conn.QueryAsync<GameWithStats>(
            """
            SELECT g.*, COUNT(gs.SessionId) AS SessionCount, MAX(gs.PlayedAt) AS LastPlayedAt
            FROM dbo.Games g
            LEFT JOIN dbo.GameSessions gs ON gs.GameId = g.GameId
            GROUP BY g.GameId, g.Name, g.MinPlayers, g.MaxPlayers, g.Description
            ORDER BY g.Name
            """);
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

    public async Task<bool> DeleteAsync(int id)
    {
        await using var conn = db.Create();
        return await conn.ExecuteAsync("DELETE FROM dbo.Games WHERE GameId = @id", new { id }) > 0;
    }

    public async Task<IEnumerable<LeaderboardEntry>> GetLeaderboardAsync(int id)
    {
        await using var conn = db.Create();
        return await conn.QueryAsync<LeaderboardEntry>(
            "SELECT * FROM dbo.fn_GetGameLeaderboard(@id) ORDER BY [Rank], Username", new { id });
    }
}
