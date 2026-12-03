using System.Data;
using Dapper;
using SRBD_Proj_Baranov.Data;
using SRBD_Proj_Baranov.Models;

namespace SRBD_Proj_Baranov.Repositories;

public class SessionsRepository(SqlConnectionFactory db)
{
    private static readonly Dictionary<string, string> Sorts = new(StringComparer.OrdinalIgnoreCase)
    {
        ["newest"] = "s.PlayedAt DESC, s.SessionId DESC",
        ["oldest"] = "s.PlayedAt, s.SessionId",
        ["upcoming"] = "CASE WHEN s.SessionStatus = 'Planned' THEN 0 ELSE 1 END, CASE WHEN s.SessionStatus = 'Planned' THEN s.PlayedAt END, s.PlayedAt DESC, s.SessionId DESC",
        ["status"] = "CASE s.SessionStatus WHEN 'Planned' THEN 0 WHEN 'InProgress' THEN 1 ELSE 2 END, s.PlayedAt DESC, s.SessionId DESC",
        ["game"] = "s.GameName, s.PlayedAt DESC, s.SessionId DESC",
        ["players"] = "s.ParticipantCount DESC, s.PlayedAt DESC, s.SessionId DESC",
    };

    public async Task<PagedResult<SessionSummary>> GetPageAsync(SessionQuery q, int? participantPlayerId)
    {
        await using var conn = db.Create();
        return await conn.QueryPageAsync<SessionSummary>(
            """
            FROM dbo.vw_SessionSummary s
            WHERE (@GameId IS NULL OR s.GameId = @GameId)
              AND (@SessionStatus IS NULL OR s.SessionStatus = @SessionStatus OR (@SessionStatus = 'Open' AND s.SessionStatus <> 'Finished'))
              AND (@ParticipantPlayerId IS NULL OR EXISTS (
                    SELECT 1 FROM dbo.SessionParticipants sp
                    WHERE sp.SessionId = s.SessionId AND sp.PlayerId = @ParticipantPlayerId AND sp.ParticipationStatus <> 'Declined'))
              AND (@Search IS NULL
                   OR s.GameName LIKE '%' + @Search + '%'
                   OR s.PlayerNames LIKE '%' + @Search + '%'
                   OR s.Notes LIKE '%' + @Search + '%')
            """,
            Sorts.Pick(q.Sort, "newest"), q,
            new { q.GameId, SessionStatus = PageQuery.Term(q.Status), ParticipantPlayerId = participantPlayerId, Search = PageQuery.Term(q.Search) },
            "s.*");
    }

    public async Task<SessionDetails?> GetByIdAsync(int id)
    {
        await using var conn = db.Create();
        await using var multi = await conn.QueryMultipleAsync(
            """
            SELECT * FROM dbo.vw_SessionSummary WHERE SessionId = @id;
            SELECT sp.PlayerId, u.Username, sp.ParticipationStatus, sp.InvitedByPlayerId, inv.Username AS InvitedByUsername,
                   sp.Score, sp.IsWinner,
                   CASE WHEN sp.ParticipationStatus IN ('Participant', 'Editor')
                        THEN RANK() OVER (PARTITION BY CASE WHEN sp.ParticipationStatus IN ('Participant', 'Editor') THEN 1 ELSE 0 END
                                          ORDER BY CASE WHEN sp.Score IS NULL THEN 1 ELSE 0 END, sp.Score DESC) END AS Place
            FROM dbo.SessionParticipants sp
            JOIN dbo.AppUsers u ON u.PlayerId = sp.PlayerId
            LEFT JOIN dbo.AppUsers inv ON inv.PlayerId = sp.InvitedByPlayerId
            WHERE sp.SessionId = @id
            ORDER BY CASE sp.ParticipationStatus WHEN 'Editor' THEN 0 WHEN 'Participant' THEN 0 WHEN 'Invited' THEN 1 ELSE 2 END,
                     CASE WHEN sp.Score IS NULL THEN 1 ELSE 0 END, sp.Score DESC, u.Username;
            """,
            new { id });

        var session = await multi.ReadSingleOrDefaultAsync<SessionDetails>();
        if (session is not null)
            session.Participants = (await multi.ReadAsync<Participant>()).ToList();
        return session;
    }

    public async Task<int> CreateAsync(int creatorPlayerId, CreateSessionRequest request)
    {
        await using var conn = db.Create();
        return await conn.QuerySingleAsync<int>(
            "dbo.usp_CreateSession",
            new
            {
                request.GameId,
                CreatedByPlayerId = creatorPlayerId,
                InvitePlayerIds = string.Join(',', request.InvitePlayerIds ?? []),
                request.PlayedAt,
                request.Notes
            },
            commandType: CommandType.StoredProcedure);
    }

    public Task UpdateAsync(int id, UpdateSessionRequest request, int? actor) =>
        ExecProcAsync("dbo.usp_UpdateSessionDetails",
            new { SessionId = id, request.PlayedAt, request.Notes, ActorPlayerId = actor });

    public Task DeleteAsync(int id, int? actor) =>
        ExecProcAsync("dbo.usp_DeleteSession", new { SessionId = id, ActorPlayerId = actor });

    public Task InviteAsync(int id, int playerId, int? actor, int invitedBy) =>
        ExecProcAsync("dbo.usp_InvitePlayer",
            new { SessionId = id, PlayerId = playerId, ActorPlayerId = actor, InvitedByPlayerId = invitedBy });

    public Task RespondAsync(int id, int playerId, bool accept) =>
        ExecProcAsync("dbo.usp_RespondToInvitation", new { SessionId = id, PlayerId = playerId, Accept = accept });

    public Task LeaveAsync(int id, int playerId) =>
        ExecProcAsync("dbo.usp_LeaveSession", new { SessionId = id, PlayerId = playerId });

    public Task RemoveParticipantAsync(int id, int playerId, int? actor) =>
        ExecProcAsync("dbo.usp_RemoveParticipant", new { SessionId = id, PlayerId = playerId, ActorPlayerId = actor });

    public Task SetParticipationStatusAsync(int id, int playerId, ParticipationStatus status, int? actor) =>
        ExecProcAsync("dbo.usp_SetParticipationStatus",
            new { SessionId = id, PlayerId = playerId, ParticipationStatus = status.ToString(), ActorPlayerId = actor });

    public Task SetScoreAsync(int id, int playerId, int score, int? actor) =>
        ExecProcAsync("dbo.usp_SetParticipantScore",
            new { SessionId = id, PlayerId = playerId, Score = score, ActorPlayerId = actor });

    public Task FinishAsync(int id, int? actor) =>
        ExecProcAsync("dbo.usp_FinishSession", new { SessionId = id, ActorPlayerId = actor });

    public Task ReopenAsync(int id, int? actor) =>
        ExecProcAsync("dbo.usp_ReopenSession", new { SessionId = id, ActorPlayerId = actor });

    public async Task<IEnumerable<SessionWinRate>> RecalculateWinRatesAsync(int id)
    {
        await using var conn = db.Create();
        return await conn.QueryAsync<SessionWinRate>(
            "dbo.usp_RecalculateSessionWinRates", new { SessionId = id }, commandType: CommandType.StoredProcedure);
    }

    public async Task<IEnumerable<GameWinRate>> GetGameWinRatesAsync(int id)
    {
        await using var conn = db.Create();
        return await conn.QueryAsync<GameWinRate>(
            "SELECT * FROM dbo.fn_GetSessionWinRates(@id) ORDER BY WinRate DESC, Username", new { id });
    }

    public async Task<IEnumerable<EveryNthScore>> GetEveryNthScoreAsync(int id, int step)
    {
        await using var conn = db.Create();
        return await conn.QueryAsync<EveryNthScore>(
            "SELECT * FROM dbo.fn_GetEveryNthPlayerScore(@id, @step) ORDER BY Place", new { id, step });
    }

    public async Task<IEnumerable<Invitation>> GetInvitationsAsync(int playerId)
    {
        await using var conn = db.Create();
        return await conn.QueryAsync<Invitation>(
            "SELECT * FROM dbo.fn_GetPlayerInvitations(@playerId) ORDER BY PlayedAt", new { playerId });
    }

    private async Task ExecProcAsync(string name, object args)
    {
        await using var conn = db.Create();
        await conn.ExecuteAsync(name, args, commandType: CommandType.StoredProcedure);
    }
}
