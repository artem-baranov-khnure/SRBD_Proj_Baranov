USE BoardGameTracker;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

-- Task 2.4. Sessions deleted as a whole cascade here too; their parent row is already gone,
-- so only sessions that still exist are checked.
CREATE OR ALTER TRIGGER dbo.trg_SessionParticipants_PreventLastRemoval
ON dbo.SessionParticipants
AFTER DELETE
AS
BEGIN
    SET NOCOUNT ON;

    IF EXISTS (
        SELECT 1
        FROM (SELECT DISTINCT SessionId FROM deleted) d
        JOIN dbo.GameSessions gs ON gs.SessionId = d.SessionId
        WHERE NOT EXISTS (SELECT 1 FROM dbo.SessionParticipants sp WHERE sp.SessionId = d.SessionId)
    )
        THROW 50010, 'Cannot remove the last participant of a game session.', 1;
END;
GO

CREATE OR ALTER TRIGGER dbo.trg_SessionParticipants_MaxPlayers
ON dbo.SessionParticipants
AFTER INSERT
AS
BEGIN
    SET NOCOUNT ON;

    IF EXISTS (
        SELECT 1
        FROM (SELECT DISTINCT SessionId FROM inserted) i
        JOIN dbo.GameSessions gs ON gs.SessionId = i.SessionId
        JOIN dbo.Games g ON g.GameId = gs.GameId
        WHERE (SELECT COUNT(*) FROM dbo.SessionParticipants sp WHERE sp.SessionId = i.SessionId) > g.MaxPlayers
    )
        THROW 50013, 'Maximum number of players for this game exceeded.', 1;
END;
GO

CREATE OR ALTER TRIGGER dbo.trg_GameSessions_AfterStatusChange
ON dbo.GameSessions
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;

    IF NOT UPDATE(Status)
        RETURN;

    DECLARE @SessionId INT;

    DECLARE changed_cursor CURSOR LOCAL FAST_FORWARD FOR
        SELECT i.SessionId
        FROM inserted i
        JOIN deleted d ON d.SessionId = i.SessionId
        WHERE i.Status <> d.Status;

    OPEN changed_cursor;
    FETCH NEXT FROM changed_cursor INTO @SessionId;

    WHILE @@FETCH_STATUS = 0
    BEGIN
        EXEC dbo.usp_RecalculateWinratesForSession @SessionId = @SessionId, @ReturnResult = 0;

        FETCH NEXT FROM changed_cursor INTO @SessionId;
    END;

    CLOSE changed_cursor;
    DEALLOCATE changed_cursor;
END;
GO
