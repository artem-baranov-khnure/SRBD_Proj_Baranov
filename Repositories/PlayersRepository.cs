using Dapper;
using SRBD_Proj_Baranov.Data;
using SRBD_Proj_Baranov.Models;

namespace SRBD_Proj_Baranov.Repositories;

public class PlayersRepository(SqlConnectionFactory db)
{
    public async Task<IEnumerable<Player>> GetAllAsync()
    {
        await using var conn = db.Create();
        return await conn.QueryAsync<Player>("SELECT * FROM dbo.Players ORDER BY Nickname");
    }

    public async Task<Player?> GetByIdAsync(int id)
    {
        await using var conn = db.Create();
        return await conn.QuerySingleOrDefaultAsync<Player>("SELECT * FROM dbo.Players WHERE PlayerId = @id", new { id });
    }

    public async Task<Player> CreateAsync(PlayerRequest request)
    {
        await using var conn = db.Create();
        return await conn.QuerySingleAsync<Player>(
            "INSERT INTO dbo.Players (Nickname) OUTPUT INSERTED.* VALUES (@Nickname)", request);
    }

    public async Task<Player?> UpdateAsync(int id, PlayerRequest request)
    {
        await using var conn = db.Create();
        return await conn.QuerySingleOrDefaultAsync<Player>(
            "UPDATE dbo.Players SET Nickname = @Nickname OUTPUT INSERTED.* WHERE PlayerId = @id",
            new { id, request.Nickname });
    }

    public async Task<bool> DeleteAsync(int id)
    {
        await using var conn = db.Create();
        return await conn.ExecuteAsync("DELETE FROM dbo.Players WHERE PlayerId = @id", new { id }) > 0;
    }

    public async Task<Game?> GetMostWonGameAsync(int id)
    {
        await using var conn = db.Create();
        return await conn.QuerySingleOrDefaultAsync<Game>(
            "SELECT * FROM dbo.Games WHERE GameId = dbo.fn_GetPlayerMostWonGameId(@id)", new { id });
    }

    public async Task<IEnumerable<PlayerHistoryItem>> GetHistoryAsync(int id)
    {
        await using var conn = db.Create();
        return await conn.QueryAsync<PlayerHistoryItem>(
            "SELECT * FROM dbo.fn_GetPlayerHistory(@id) ORDER BY PlayedAt DESC", new { id });
    }

    public async Task<decimal> GetWinRateAsync(int id, int? gameId)
    {
        await using var conn = db.Create();
        return await conn.ExecuteScalarAsync<decimal>("SELECT dbo.fn_GetPlayerWinRate(@id, @gameId)", new { id, gameId });
    }
}
