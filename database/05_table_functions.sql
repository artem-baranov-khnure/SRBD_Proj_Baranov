USE BoardGameTracker;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

CREATE OR ALTER FUNCTION dbo.fn_GetPlayerHistory (@PlayerId INT)
RETURNS TABLE
AS
RETURN
    SELECT
        gs.SessionId,
        gs.GameId,
        g.Name AS GameName,
        gs.PlayedAt,
        gs.Status,
        sp.Score,
        sp.IsWinner,
        (SELECT COUNT(*) FROM dbo.SessionParticipants x WHERE x.SessionId = gs.SessionId) AS ParticipantCount
    FROM dbo.SessionParticipants sp
    JOIN dbo.GameSessions gs ON gs.SessionId = sp.SessionId
    JOIN dbo.Games g ON g.GameId = gs.GameId
    WHERE sp.PlayerId = @PlayerId;
GO

CREATE OR ALTER FUNCTION dbo.fn_GetGameLeaderboard (@GameId INT)
RETURNS TABLE
AS
RETURN
    SELECT
        RANK() OVER (ORDER BY s.WinRate DESC, s.Wins DESC) AS [Rank],
        s.PlayerId,
        p.Nickname,
        s.GamesPlayed,
        s.Wins,
        s.WinRate,
        s.LastRecalculatedAt
    FROM dbo.PlayerGameStats s
    JOIN dbo.Players p ON p.PlayerId = s.PlayerId
    WHERE s.GameId = @GameId
      AND s.GamesPlayed > 0;
GO

-- Task 2.3. Participants are walked in placement order (score desc); every @Step-th one is returned.
-- Returns an empty set for unfinished sessions or @Step < 1, since functions cannot raise errors.
CREATE OR ALTER FUNCTION dbo.fn_GetEveryNthPlayerScore (@SessionId INT, @Step INT)
RETURNS @Result TABLE
(
    Position  INT          NOT NULL,
    PlayerId  INT          NOT NULL,
    Nickname  NVARCHAR(50) NOT NULL,
    Score     INT          NULL,
    IsWinner  BIT          NOT NULL
)
AS
BEGIN
    IF @Step IS NULL OR @Step < 1
       OR NOT EXISTS (SELECT 1 FROM dbo.GameSessions WHERE SessionId = @SessionId AND Status = 'Finished')
        RETURN;

    DECLARE @Position INT = 0,
            @PlayerId INT,
            @Nickname NVARCHAR(50),
            @Score INT,
            @IsWinner BIT;

    DECLARE participant_cursor CURSOR LOCAL FAST_FORWARD FOR
        SELECT sp.PlayerId, p.Nickname, sp.Score, sp.IsWinner
        FROM dbo.SessionParticipants sp
        JOIN dbo.Players p ON p.PlayerId = sp.PlayerId
        WHERE sp.SessionId = @SessionId
        ORDER BY sp.Score DESC, sp.PlayerId;

    OPEN participant_cursor;
    FETCH NEXT FROM participant_cursor INTO @PlayerId, @Nickname, @Score, @IsWinner;

    WHILE @@FETCH_STATUS = 0
    BEGIN
        SET @Position += 1;

        IF @Position % @Step = 0
            INSERT INTO @Result (Position, PlayerId, Nickname, Score, IsWinner)
            VALUES (@Position, @PlayerId, @Nickname, @Score, @IsWinner);

        FETCH NEXT FROM participant_cursor INTO @PlayerId, @Nickname, @Score, @IsWinner;
    END;

    CLOSE participant_cursor;
    DEALLOCATE participant_cursor;

    RETURN;
END;
GO
