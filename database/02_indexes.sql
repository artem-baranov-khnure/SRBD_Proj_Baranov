USE BoardGameTracker;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

DROP INDEX IF EXISTS IX_Sessions_GameId_PlayedAt ON dbo.Sessions;
CREATE NONCLUSTERED INDEX IX_Sessions_GameId_PlayedAt
    ON dbo.Sessions (GameId, PlayedAt DESC)
    INCLUDE (Status);
GO

DROP INDEX IF EXISTS IX_Sessions_Finished ON dbo.Sessions;
CREATE NONCLUSTERED INDEX IX_Sessions_Finished
    ON dbo.Sessions (GameId, FinishedAt)
    WHERE Status = 'Finished';
GO

DROP INDEX IF EXISTS IX_Sessions_CreatedBy ON dbo.Sessions;
CREATE NONCLUSTERED INDEX IX_Sessions_CreatedBy
    ON dbo.Sessions (CreatedByPlayerId)
    WHERE CreatedByPlayerId IS NOT NULL;
GO

DROP INDEX IF EXISTS IX_SessionParticipants_PlayerId_ParticipationStatus ON dbo.SessionParticipants;
CREATE NONCLUSTERED INDEX IX_SessionParticipants_PlayerId_ParticipationStatus
    ON dbo.SessionParticipants (PlayerId, ParticipationStatus)
    INCLUDE (Score, IsWinner);
GO

DROP INDEX IF EXISTS IX_SessionParticipants_Invited ON dbo.SessionParticipants;
CREATE NONCLUSTERED INDEX IX_SessionParticipants_Invited
    ON dbo.SessionParticipants (PlayerId, SessionId)
    INCLUDE (InvitedByPlayerId)
    WHERE ParticipationStatus = 'Invited';
GO

DROP INDEX IF EXISTS IX_PlayerGameStats_GameId_WinRate ON dbo.PlayerGameStats;
CREATE NONCLUSTERED INDEX IX_PlayerGameStats_GameId_WinRate
    ON dbo.PlayerGameStats (GameId, WinRate DESC)
    INCLUDE (GamesPlayed, Wins);
GO
