USE BoardGameTracker;
GO

CREATE INDEX IX_Sessions_GameId_PlayedAt
    ON dbo.Sessions (GameId, PlayedAt DESC)
    INCLUDE (SessionStatus);

CREATE INDEX IX_Sessions_Finished
    ON dbo.Sessions (GameId, FinishedAt)
    WHERE SessionStatus = 'Finished';

CREATE INDEX IX_Sessions_CreatedByPlayerId
    ON dbo.Sessions (CreatedByPlayerId);

CREATE INDEX IX_SessionParticipants_PlayerId_ParticipationStatus
    ON dbo.SessionParticipants (PlayerId, ParticipationStatus)
    INCLUDE (Score, IsWinner);

CREATE INDEX IX_SessionParticipants_Invited
    ON dbo.SessionParticipants (PlayerId, SessionId)
    INCLUDE (InvitedByPlayerId)
    WHERE ParticipationStatus = 'Invited';

CREATE INDEX IX_PlayerGameStats_GameId_WinRate
    ON dbo.PlayerGameStats (GameId, WinRate DESC)
    INCLUDE (GamesPlayed, Wins);

CREATE INDEX IX_SessionAudit_SessionId
    ON dbo.SessionAudit (SessionId, ChangedAt);
GO
