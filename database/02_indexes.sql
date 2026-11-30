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

DROP INDEX IF EXISTS IX_SessionParticipants_PlayerId ON dbo.SessionParticipants;
CREATE NONCLUSTERED INDEX IX_SessionParticipants_PlayerId
    ON dbo.SessionParticipants (PlayerId)
    INCLUDE (Score, IsWinner);
GO

DROP INDEX IF EXISTS IX_PlayerGameStats_GameId_WinRate ON dbo.PlayerGameStats;
CREATE NONCLUSTERED INDEX IX_PlayerGameStats_GameId_WinRate
    ON dbo.PlayerGameStats (GameId, WinRate DESC)
    INCLUDE (GamesPlayed, Wins);
GO

DROP INDEX IF EXISTS IX_AppUsers_PlayerId ON dbo.AppUsers;
CREATE NONCLUSTERED INDEX IX_AppUsers_PlayerId
    ON dbo.AppUsers (PlayerId)
    WHERE PlayerId IS NOT NULL;
GO
