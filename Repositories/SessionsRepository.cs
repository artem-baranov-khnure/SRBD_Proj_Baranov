using System.Data;
using Dapper;
using SRBD_Proj_Baranov.Data;
using SRBD_Proj_Baranov.Models;

namespace SRBD_Proj_Baranov.Repositories;

public class SessionsRepository(SqlConnectionFactory db)
{
    public async Task<IEnumerable<SessionSummary>> GetAllAsync(int? gameId, string? status)
    {
        await using var conn = db.Create();
        return await conn.QueryAsync<SessionSummary>(
            """
            SELECT * FROM dbo.vw_SessionSummary
            WHERE (@gameId IS NULL OR GameId = @gameId)
              AND (@status IS NULL OR Status = @status)
            ORDER BY PlayedAt DESC
            """,
            new { gameId, status });
    }

    public async Task<SessionDetails?> GetByIdAsync(int id)
    {
        await using var conn = db.Create();
        await using var multi = await conn.QueryMultipleAsync(
            """
            SELECT * FROM dbo.vw_SessionSummary WHERE SessionId = @id;
            SELECT sp.PlayerId, p.Nickname, sp.Score, sp.IsWinner
            FROM dbo.SessionParticipants sp
            JOIN dbo.Players p ON p.PlayerId = sp.PlayerId
            WHERE sp.SessionId = @id
            ORDER BY CASE WHEN sp.Score IS NULL THEN 1 ELSE 0 END, sp.Score DESC, p.Nickname;
            """,
            new { id });

        var session = await multi.ReadSingleOrDefaultAsync<SessionDetails>();
        if (session is not null)
            session.Participants = (await multi.ReadAsync<Participant>()).ToList();
        return session;
    }

    public async Task<int> CreateAsync(CreateSessionRequest request)
    {
        await using var conn = db.Create();
        return await conn.QuerySingleAsync<int>(
            "dbo.usp_CreateGameSession",
            new
            {
                request.GameId,
                PlayerIds = string.Join(',', request.PlayerIds),
                request.PlayedAt,
                request.Notes
            },
            commandType: CommandType.StoredProcedure);
    }

    public async Task<bool> UpdateAsync(int id, UpdateSessionRequest request)
    {
        await using var conn = db.Create();
        return await conn.ExecuteAsync(
            "UPDATE dbo.GameSessions SET PlayedAt = @PlayedAt, Notes = @Notes WHERE SessionId = @id",
            new { id, request.PlayedAt, request.Notes }) > 0;
    }

    public Task DeleteAsync(int id) => ExecProcAsync("dbo.usp_DeleteSession", new { SessionId = id });

    public Task AddParticipantAsync(int id, AddParticipantRequest request) =>
        ExecProcAsync("dbo.usp_AddParticipant", new { SessionId = id, request.PlayerId, request.Score });

    public Task SetScoreAsync(int id, int playerId, int score) =>
        ExecProcAsync("dbo.usp_SetParticipantScore", new { SessionId = id, PlayerId = playerId, Score = score });

    public Task RemoveParticipantAsync(int id, int playerId) =>
        ExecProcAsync("dbo.usp_RemoveParticipant", new { SessionId = id, PlayerId = playerId });

    public Task FinishAsync(int id) => ExecProcAsync("dbo.usp_FinishSession", new { SessionId = id });

    public Task ReopenAsync(int id) => ExecProcAsync("dbo.usp_ReopenSession", new { SessionId = id });

    public async Task<IEnumerable<SessionWinrate>> RecalculateWinratesAsync(int id)
    {
        await using var conn = db.Create();
        return await conn.QueryAsync<SessionWinrate>(
            "dbo.usp_RecalculateWinratesForSession", new { SessionId = id }, commandType: CommandType.StoredProcedure);
    }

    public async Task<IEnumerable<EveryNthScore>> GetEveryNthScoreAsync(int id, int step)
    {
        await using var conn = db.Create();
        return await conn.QueryAsync<EveryNthScore>(
            "SELECT * FROM dbo.fn_GetEveryNthPlayerScore(@id, @step) ORDER BY Position", new { id, step });
    }

    private async Task ExecProcAsync(string name, object args)
    {
        await using var conn = db.Create();
        await conn.ExecuteAsync(name, args, commandType: CommandType.StoredProcedure);
    }
}
