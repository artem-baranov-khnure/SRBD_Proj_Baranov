USE BoardGameTracker;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

DROP INDEX IF EXISTS IX_GameSessions_GameId_PlayedAt ON dbo.GameSessions;
CREATE NONCLUSTERED INDEX IX_GameSessions_GameId_PlayedAt
    ON dbo.GameSessions (GameId, PlayedAt DESC)
    INCLUDE (Status);
GO

DROP INDEX IF EXISTS IX_GameSessions_Finished ON dbo.GameSessions;
CREATE NONCLUSTERED INDEX IX_GameSessions_Finished
    ON dbo.GameSessions (GameId, FinishedAt)
    WHERE Status = 'Finished';
GO

DROP INDEX IF EXISTS IX_GameSessions_CreatedBy ON dbo.GameSessions;
CREATE NONCLUSTERED INDEX IX_GameSessions_CreatedBy
    ON dbo.GameSessions (CreatedByPlayerId)
    WHERE CreatedByPlayerId IS NOT NULL;
GO

DROP INDEX IF EXISTS IX_SessionParticipants_PlayerId ON dbo.SessionParticipants;
DROP INDEX IF EXISTS IX_SessionParticipants_PlayerId_Status ON dbo.SessionParticipants;
CREATE NONCLUSTERED INDEX IX_SessionParticipants_PlayerId_Status
    ON dbo.SessionParticipants (PlayerId, Status)
    INCLUDE (Score, IsWinner);
GO

DROP INDEX IF EXISTS IX_SessionParticipants_Invited ON dbo.SessionParticipants;
CREATE NONCLUSTERED INDEX IX_SessionParticipants_Invited
    ON dbo.SessionParticipants (PlayerId, SessionId)
    INCLUDE (InvitedByPlayerId, UpdatedAt)
    WHERE Status = 'Invited';
GO

DROP INDEX IF EXISTS IX_PlayerGameStats_GameId_WinRate ON dbo.PlayerGameStats;
CREATE NONCLUSTERED INDEX IX_PlayerGameStats_GameId_WinRate
    ON dbo.PlayerGameStats (GameId, WinRate DESC)
    INCLUDE (GamesPlayed, Wins);
GO

DROP INDEX IF EXISTS IX_AppUsers_PlayerId ON dbo.AppUsers;
GO
