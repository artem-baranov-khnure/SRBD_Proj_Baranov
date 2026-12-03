USE BoardGameTracker;
GO

CREATE TRIGGER dbo.trg_SessionParticipants_KeepLastEditor
ON dbo.SessionParticipants
AFTER UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;

    IF NOT EXISTS (SELECT 1 FROM deleted WHERE ParticipationStatus = 'Editor')
        RETURN;

    IF EXISTS (
        SELECT 1
        FROM (SELECT DISTINCT SessionId FROM deleted WHERE ParticipationStatus = 'Editor') d
        JOIN dbo.Sessions s ON s.SessionId = d.SessionId
        WHERE NOT EXISTS (
            SELECT 1
            FROM dbo.SessionParticipants sp
            WHERE sp.SessionId = d.SessionId
              AND sp.ParticipationStatus = 'Editor'
        )
    )
        THROW 50010, N'Не можна прибрати останнього редактора партії.', 1;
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
        FROM (
            SELECT i.SessionId, COUNT(*) AS SeatsTaken
            FROM inserted i
            LEFT JOIN deleted d ON d.SessionId = i.SessionId AND d.PlayerId = i.PlayerId
            WHERE i.ParticipationStatus <> 'Declined'
              AND (d.PlayerId IS NULL OR d.ParticipationStatus = 'Declined')
            GROUP BY i.SessionId
        ) c
        JOIN dbo.Sessions s ON s.SessionId = c.SessionId
        JOIN dbo.Games g ON g.GameId = s.GameId
        CROSS APPLY (
            SELECT COUNT(*) AS Seats
            FROM dbo.SessionParticipants sp
            WHERE sp.SessionId = c.SessionId
              AND sp.ParticipationStatus <> 'Declined'
        ) t
        WHERE t.Seats > g.MaxPlayers
    )
        THROW 50013, N'Забагато гравців для цієї гри.', 1;
END;
GO

CREATE TRIGGER dbo.trg_Sessions_RecalculateStats
ON dbo.Sessions
AFTER UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @Players TABLE (PlayerId INT PRIMARY KEY);

    IF EXISTS (SELECT 1 FROM inserted)
        INSERT INTO @Players (PlayerId)
        SELECT DISTINCT sp.PlayerId
        FROM inserted i
        JOIN deleted d ON d.SessionId = i.SessionId
        JOIN dbo.SessionParticipants sp ON sp.SessionId = i.SessionId
        WHERE (i.SessionStatus <> d.SessionStatus OR i.GameId <> d.GameId)
          AND 'Finished' IN (i.SessionStatus, d.SessionStatus);
    ELSE
        INSERT INTO @Players (PlayerId)
        SELECT DISTINCT pgs.PlayerId
        FROM dbo.PlayerGameStats pgs
        WHERE pgs.GameId IN (SELECT GameId FROM deleted WHERE SessionStatus = 'Finished');

    DECLARE @PlayerId INT;

    DECLARE player_cursor CURSOR LOCAL FAST_FORWARD FOR
        SELECT PlayerId FROM @Players;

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

    INSERT INTO dbo.SessionAudit (SessionId, Operation)
    SELECT
        ISNULL(i.SessionId, d.SessionId),
        CASE
            WHEN d.SessionId IS NULL THEN 'Insert'
            WHEN i.SessionId IS NULL THEN 'Delete'
            ELSE 'Update'
        END
    FROM inserted i
    FULL JOIN deleted d ON d.SessionId = i.SessionId;
END;
GO
