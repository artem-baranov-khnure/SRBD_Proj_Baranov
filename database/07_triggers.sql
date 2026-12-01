USE BoardGameTracker;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

DROP TRIGGER IF EXISTS dbo.trg_SessionParticipants_PreventLastRemoval;
GO

-- Task 2.4, adapted: a session must always keep at least one Editor (an editor is also a participant,
-- so the last participant can never be removed either). Covers deletes and demotions/status changes.
-- Whole-session deletes cascade here too; their parent row is already gone, so only existing sessions are checked.
CREATE OR ALTER TRIGGER dbo.trg_SessionParticipants_PreventLastEditorRemoval
ON dbo.SessionParticipants
AFTER DELETE, UPDATE
AS
BEGIN
    SET NOCOUNT ON;

    IF NOT EXISTS (SELECT 1 FROM deleted WHERE Status = 'Editor')
        RETURN;

    IF EXISTS (
        SELECT 1
        FROM (SELECT DISTINCT SessionId FROM deleted WHERE Status = 'Editor') d
        JOIN dbo.GameSessions gs ON gs.SessionId = d.SessionId
        WHERE NOT EXISTS (SELECT 1 FROM dbo.SessionParticipants sp
                          WHERE sp.SessionId = d.SessionId AND sp.Status = 'Editor')
    )
        THROW 50010, 'Cannot remove the last editor of a game session.', 1;
END;
GO

-- Invited players reserve a seat; declined ones do not.
CREATE OR ALTER TRIGGER dbo.trg_SessionParticipants_MaxPlayers
ON dbo.SessionParticipants
AFTER INSERT, UPDATE
AS
BEGIN
    SET NOCOUNT ON;

    IF EXISTS (
        SELECT 1
        FROM (SELECT DISTINCT SessionId FROM inserted WHERE Status <> 'Declined') i
        JOIN dbo.GameSessions gs ON gs.SessionId = i.SessionId
        JOIN dbo.Games g ON g.GameId = gs.GameId
        WHERE (SELECT COUNT(*) FROM dbo.SessionParticipants sp
               WHERE sp.SessionId = i.SessionId AND sp.Status <> 'Declined') > g.MaxPlayers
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
