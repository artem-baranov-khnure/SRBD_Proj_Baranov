USE BoardGameTracker;
GO

CREATE TRIGGER dbo.trg_SessionParticipants_KeepLastEditor
ON dbo.SessionParticipants
AFTER UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;

    IF EXISTS (
        SELECT 1
        FROM deleted d
        JOIN dbo.Sessions s ON s.SessionId = d.SessionId
        WHERE d.ParticipationStatus = 'Editor'
          AND NOT EXISTS (
              SELECT 1
              FROM dbo.SessionParticipants sp
              WHERE sp.SessionId = d.SessionId
                AND sp.ParticipationStatus = 'Editor'
          )
    )
        THROW 50010, 'Cannot remove the last editor of a game session.', 1;
END;
GO

CREATE TRIGGER dbo.trg_SessionParticipants_MaxPlayers
ON dbo.SessionParticipants
AFTER INSERT, UPDATE
AS
BEGIN
    SET NOCOUNT ON;

    IF EXISTS (
        SELECT 1
        FROM dbo.Sessions s
        JOIN dbo.Games g ON g.GameId = s.GameId
        WHERE s.SessionId IN (SELECT SessionId FROM inserted)
          AND (
              SELECT COUNT(*)
              FROM dbo.SessionParticipants sp
              WHERE sp.SessionId = s.SessionId
                AND sp.ParticipationStatus <> 'Declined'
          ) > g.MaxPlayers
    )
        THROW 50013, 'Maximum number of players for this game exceeded.', 1;
END;
GO

CREATE TRIGGER dbo.trg_Sessions_RecalculateStats
ON dbo.Sessions
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;

    IF NOT UPDATE(SessionStatus)
        RETURN;

    DECLARE @PlayerId INT;

    DECLARE player_cursor CURSOR LOCAL FAST_FORWARD FOR
        SELECT DISTINCT sp.PlayerId
        FROM inserted i
        JOIN deleted d ON d.SessionId = i.SessionId
        JOIN dbo.SessionParticipants sp ON sp.SessionId = i.SessionId
        WHERE i.SessionStatus <> d.SessionStatus;

    OPEN player_cursor;
    FETCH NEXT FROM player_cursor INTO @PlayerId;

    WHILE @@FETCH_STATUS = 0
    BEGIN
        EXEC dbo.usp_RecalculatePlayerStats @PlayerId = @PlayerId;
        FETCH NEXT FROM player_cursor INTO @PlayerId;
    END;

    CLOSE player_cursor;
    DEALLOCATE player_cursor;
END;
GO

CREATE TRIGGER dbo.trg_Sessions_Audit
ON dbo.Sessions
AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;

    INSERT INTO dbo.SessionAudit (SessionId, Operation, OldSessionStatus, NewSessionStatus, OldPlayedAt, NewPlayedAt)
    SELECT
        ISNULL(i.SessionId, d.SessionId),
        CASE
            WHEN d.SessionId IS NULL THEN 'Insert'
            WHEN i.SessionId IS NULL THEN 'Delete'
            ELSE 'Update'
        END,
        d.SessionStatus,
        i.SessionStatus,
        d.PlayedAt,
        i.PlayedAt
    FROM inserted i
    FULL JOIN deleted d ON d.SessionId = i.SessionId;
END;
GO
