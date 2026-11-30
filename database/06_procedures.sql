USE BoardGameTracker;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

CREATE OR ALTER PROCEDURE dbo.usp_RecalculatePlayerStats
    @PlayerId INT,
    @GameId   INT
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @Played INT, @Wins INT;

    SELECT @Played = COUNT(*),
           @Wins = ISNULL(SUM(CAST(sp.IsWinner AS INT)), 0)
    FROM dbo.SessionParticipants sp
    JOIN dbo.GameSessions gs ON gs.SessionId = sp.SessionId
    WHERE sp.PlayerId = @PlayerId
      AND gs.GameId = @GameId
      AND gs.Status = 'Finished';

    MERGE dbo.PlayerGameStats AS t
    USING (SELECT @PlayerId AS PlayerId, @GameId AS GameId) AS s
       ON t.PlayerId = s.PlayerId AND t.GameId = s.GameId
    WHEN MATCHED AND @Played = 0 THEN
        DELETE
    WHEN MATCHED THEN
        UPDATE SET GamesPlayed = @Played,
                   Wins = @Wins,
                   WinRate = CAST(100.0 * @Wins / @Played AS DECIMAL(5,2)),
                   LastRecalculatedAt = SYSUTCDATETIME()
    WHEN NOT MATCHED AND @Played > 0 THEN
        INSERT (PlayerId, GameId, GamesPlayed, Wins, WinRate)
        VALUES (@PlayerId, @GameId, @Played, @Wins, CAST(100.0 * @Wins / @Played AS DECIMAL(5,2)));

    UPDATE p
    SET TotalGames = x.Played,
        TotalWins = x.Wins,
        WinRate = CASE WHEN x.Played = 0 THEN 0 ELSE CAST(100.0 * x.Wins / x.Played AS DECIMAL(5,2)) END
    FROM dbo.Players p
    CROSS APPLY (
        SELECT COUNT(*) AS Played, ISNULL(SUM(CAST(sp.IsWinner AS INT)), 0) AS Wins
        FROM dbo.SessionParticipants sp
        JOIN dbo.GameSessions gs ON gs.SessionId = sp.SessionId
        WHERE sp.PlayerId = p.PlayerId AND gs.Status = 'Finished'
    ) x
    WHERE p.PlayerId = @PlayerId;
END;
GO

-- Task 2.2 (cursor procedure).
CREATE OR ALTER PROCEDURE dbo.usp_RecalculateWinratesForSession
    @SessionId    INT,
    @ReturnResult BIT = 1
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE @GameId INT = (SELECT GameId FROM dbo.GameSessions WHERE SessionId = @SessionId);
    IF @GameId IS NULL
        THROW 50001, 'Game session not found.', 1;

    DECLARE @PlayerId INT;

    BEGIN TRANSACTION;

    DECLARE participant_cursor CURSOR LOCAL FAST_FORWARD FOR
        SELECT PlayerId FROM dbo.SessionParticipants WHERE SessionId = @SessionId;

    OPEN participant_cursor;
    FETCH NEXT FROM participant_cursor INTO @PlayerId;

    WHILE @@FETCH_STATUS = 0
    BEGIN
        EXEC dbo.usp_RecalculatePlayerStats @PlayerId = @PlayerId, @GameId = @GameId;
        FETCH NEXT FROM participant_cursor INTO @PlayerId;
    END;

    CLOSE participant_cursor;
    DEALLOCATE participant_cursor;

    COMMIT TRANSACTION;

    IF @ReturnResult = 1
    SELECT s.PlayerId, p.Nickname, s.GameId, s.GamesPlayed, s.Wins, s.WinRate, p.WinRate AS OverallWinRate
    FROM dbo.SessionParticipants sp
    JOIN dbo.Players p ON p.PlayerId = sp.PlayerId
    LEFT JOIN dbo.PlayerGameStats s ON s.PlayerId = sp.PlayerId AND s.GameId = @GameId
    WHERE sp.SessionId = @SessionId;
END;
GO

CREATE OR ALTER PROCEDURE dbo.usp_RecalculateAllStats
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    BEGIN TRANSACTION;

    DELETE FROM dbo.PlayerGameStats;

    INSERT INTO dbo.PlayerGameStats (PlayerId, GameId, GamesPlayed, Wins, WinRate)
    SELECT sp.PlayerId,
           gs.GameId,
           COUNT(*),
           SUM(CAST(sp.IsWinner AS INT)),
           CAST(100.0 * SUM(CAST(sp.IsWinner AS INT)) / COUNT(*) AS DECIMAL(5,2))
    FROM dbo.SessionParticipants sp
    JOIN dbo.GameSessions gs ON gs.SessionId = sp.SessionId
    WHERE gs.Status = 'Finished'
    GROUP BY sp.PlayerId, gs.GameId;

    UPDATE p
    SET TotalGames = ISNULL(x.Played, 0),
        TotalWins = ISNULL(x.Wins, 0),
        WinRate = CASE WHEN ISNULL(x.Played, 0) = 0 THEN 0 ELSE CAST(100.0 * x.Wins / x.Played AS DECIMAL(5,2)) END
    FROM dbo.Players p
    LEFT JOIN (
        SELECT PlayerId, SUM(GamesPlayed) AS Played, SUM(Wins) AS Wins
        FROM dbo.PlayerGameStats
        GROUP BY PlayerId
    ) x ON x.PlayerId = p.PlayerId;

    COMMIT TRANSACTION;

    SELECT * FROM dbo.vw_PlayerOverallStats;
END;
GO

CREATE OR ALTER PROCEDURE dbo.usp_CreateGameSession
    @GameId    INT,
    @PlayerIds NVARCHAR(MAX),
    @PlayedAt  DATETIME2(0) = NULL,
    @Notes     NVARCHAR(500) = NULL,
    @SessionId INT = NULL OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE @MinPlayers INT, @MaxPlayers INT;
    SELECT @MinPlayers = MinPlayers, @MaxPlayers = MaxPlayers FROM dbo.Games WHERE GameId = @GameId;
    IF @MinPlayers IS NULL
        THROW 50002, 'Game not found.', 1;

    DECLARE @Players TABLE (PlayerId INT PRIMARY KEY);
    INSERT INTO @Players (PlayerId)
    SELECT DISTINCT TRY_CAST(LTRIM(RTRIM(value)) AS INT)
    FROM STRING_SPLIT(ISNULL(@PlayerIds, N''), N',')
    WHERE TRY_CAST(LTRIM(RTRIM(value)) AS INT) IS NOT NULL;

    DECLARE @Count INT = (SELECT COUNT(*) FROM @Players);
    IF @Count < @MinPlayers OR @Count > @MaxPlayers
    BEGIN
        DECLARE @Msg NVARCHAR(200) = CONCAT(N'This game requires between ', @MinPlayers, N' and ', @MaxPlayers, N' players, got ', @Count, N'.');
        THROW 50003, @Msg, 1;
    END;

    IF EXISTS (SELECT 1 FROM @Players x WHERE NOT EXISTS (SELECT 1 FROM dbo.Players p WHERE p.PlayerId = x.PlayerId))
        THROW 50004, 'One or more players not found.', 1;

    BEGIN TRANSACTION;

    INSERT INTO dbo.GameSessions (GameId, PlayedAt, Notes)
    VALUES (@GameId, ISNULL(@PlayedAt, SYSUTCDATETIME()), @Notes);

    SET @SessionId = SCOPE_IDENTITY();

    INSERT INTO dbo.SessionParticipants (SessionId, PlayerId)
    SELECT @SessionId, PlayerId FROM @Players;

    COMMIT TRANSACTION;

    SELECT @SessionId AS SessionId;
END;
GO

CREATE OR ALTER PROCEDURE dbo.usp_AddParticipant
    @SessionId INT,
    @PlayerId  INT,
    @Score     INT = NULL
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @Status VARCHAR(20) = (SELECT Status FROM dbo.GameSessions WHERE SessionId = @SessionId);
    IF @Status IS NULL
        THROW 50001, 'Game session not found.', 1;
    IF @Status = 'Finished'
        THROW 50005, 'Game session is finished and cannot be modified.', 1;
    IF NOT EXISTS (SELECT 1 FROM dbo.Players WHERE PlayerId = @PlayerId)
        THROW 50004, 'Player not found.', 1;
    IF EXISTS (SELECT 1 FROM dbo.SessionParticipants WHERE SessionId = @SessionId AND PlayerId = @PlayerId)
        THROW 50006, 'Player already participates in this game session.', 1;

    INSERT INTO dbo.SessionParticipants (SessionId, PlayerId, Score)
    VALUES (@SessionId, @PlayerId, @Score);
END;
GO

CREATE OR ALTER PROCEDURE dbo.usp_SetParticipantScore
    @SessionId INT,
    @PlayerId  INT,
    @Score     INT
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @Status VARCHAR(20) = (SELECT Status FROM dbo.GameSessions WHERE SessionId = @SessionId);
    IF @Status IS NULL
        THROW 50001, 'Game session not found.', 1;
    IF @Status = 'Finished'
        THROW 50005, 'Game session is finished and cannot be modified.', 1;

    UPDATE dbo.SessionParticipants
    SET Score = @Score
    WHERE SessionId = @SessionId AND PlayerId = @PlayerId;

    IF @@ROWCOUNT = 0
        THROW 50007, 'Player does not participate in this game session.', 1;
END;
GO

CREATE OR ALTER PROCEDURE dbo.usp_RemoveParticipant
    @SessionId INT,
    @PlayerId  INT
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @Status VARCHAR(20) = (SELECT Status FROM dbo.GameSessions WHERE SessionId = @SessionId);
    IF @Status IS NULL
        THROW 50001, 'Game session not found.', 1;
    IF @Status = 'Finished'
        THROW 50005, 'Game session is finished and cannot be modified.', 1;

    DELETE FROM dbo.SessionParticipants
    WHERE SessionId = @SessionId AND PlayerId = @PlayerId;

    IF @@ROWCOUNT = 0
        THROW 50007, 'Player does not participate in this game session.', 1;
END;
GO

CREATE OR ALTER PROCEDURE dbo.usp_FinishSession
    @SessionId INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE @Status VARCHAR(20), @MinPlayers INT;
    SELECT @Status = gs.Status, @MinPlayers = g.MinPlayers
    FROM dbo.GameSessions gs
    JOIN dbo.Games g ON g.GameId = gs.GameId
    WHERE gs.SessionId = @SessionId;

    IF @Status IS NULL
        THROW 50001, 'Game session not found.', 1;
    IF @Status = 'Finished'
        THROW 50009, 'Game session is already finished.', 1;
    IF dbo.fn_GetSessionParticipantCount(@SessionId) < @MinPlayers
        THROW 50008, 'Not enough participants to finish this game session.', 1;
    IF EXISTS (SELECT 1 FROM dbo.SessionParticipants WHERE SessionId = @SessionId AND Score IS NULL)
        THROW 50011, 'All participants must have a score before finishing.', 1;

    BEGIN TRANSACTION;

    UPDATE sp
    SET IsWinner = CASE WHEN sp.Score = m.MaxScore THEN 1 ELSE 0 END
    FROM dbo.SessionParticipants sp
    CROSS JOIN (SELECT MAX(Score) AS MaxScore FROM dbo.SessionParticipants WHERE SessionId = @SessionId) m
    WHERE sp.SessionId = @SessionId;

    -- Stats are recalculated by trg_GameSessions_AfterStatusChange.
    UPDATE dbo.GameSessions
    SET Status = 'Finished', FinishedAt = SYSUTCDATETIME()
    WHERE SessionId = @SessionId;

    COMMIT TRANSACTION;
END;
GO

CREATE OR ALTER PROCEDURE dbo.usp_ReopenSession
    @SessionId INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE @Status VARCHAR(20) = (SELECT Status FROM dbo.GameSessions WHERE SessionId = @SessionId);
    IF @Status IS NULL
        THROW 50001, 'Game session not found.', 1;
    IF @Status <> 'Finished'
        THROW 50012, 'Game session is not finished.', 1;

    BEGIN TRANSACTION;

    UPDATE dbo.SessionParticipants SET IsWinner = 0 WHERE SessionId = @SessionId;

    UPDATE dbo.GameSessions
    SET Status = 'InProgress', FinishedAt = NULL
    WHERE SessionId = @SessionId;

    COMMIT TRANSACTION;
END;
GO

CREATE OR ALTER PROCEDURE dbo.usp_DeleteSession
    @SessionId INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE @GameId INT, @Status VARCHAR(20);
    SELECT @GameId = GameId, @Status = Status FROM dbo.GameSessions WHERE SessionId = @SessionId;
    IF @GameId IS NULL
        THROW 50001, 'Game session not found.', 1;

    DECLARE @Affected TABLE (PlayerId INT PRIMARY KEY);
    INSERT INTO @Affected SELECT PlayerId FROM dbo.SessionParticipants WHERE SessionId = @SessionId;

    BEGIN TRANSACTION;

    DELETE FROM dbo.GameSessions WHERE SessionId = @SessionId;

    IF @Status = 'Finished'
    BEGIN
        DECLARE @PlayerId INT = (SELECT MIN(PlayerId) FROM @Affected);
        WHILE @PlayerId IS NOT NULL
        BEGIN
            EXEC dbo.usp_RecalculatePlayerStats @PlayerId = @PlayerId, @GameId = @GameId;
            SET @PlayerId = (SELECT MIN(PlayerId) FROM @Affected WHERE PlayerId > @PlayerId);
        END;
    END;

    COMMIT TRANSACTION;
END;
GO
