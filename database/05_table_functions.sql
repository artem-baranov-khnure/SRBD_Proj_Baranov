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
        CASE WHEN gs.Status = 'InProgress' AND gs.PlayedAt > SYSDATETIME() THEN 'Planned' ELSE gs.Status END AS Status,
        sp.Status AS ParticipationStatus,
        sp.Score,
        sp.IsWinner,
        (SELECT COUNT(*) FROM dbo.SessionParticipants x
          WHERE x.SessionId = gs.SessionId AND x.Status IN ('Participant', 'Editor')) AS ParticipantCount
    FROM dbo.SessionParticipants sp
    JOIN dbo.GameSessions gs ON gs.SessionId = sp.SessionId
    JOIN dbo.Games g ON g.GameId = gs.GameId
    WHERE sp.PlayerId = @PlayerId
      AND sp.Status IN ('Participant', 'Editor');
GO

CREATE OR ALTER FUNCTION dbo.fn_GetPlayerInvitations (@PlayerId INT)
RETURNS TABLE
AS
RETURN
    SELECT
        gs.SessionId,
        gs.GameId,
        g.Name AS GameName,
        gs.PlayedAt,
        sp.InvitedByPlayerId,
        inv.Nickname AS InvitedByNickname,
        sp.UpdatedAt AS InvitedAt,
        (SELECT COUNT(*) FROM dbo.SessionParticipants x
          WHERE x.SessionId = gs.SessionId AND x.Status IN ('Participant', 'Editor')) AS ParticipantCount,
        g.MaxPlayers
    FROM dbo.SessionParticipants sp
    JOIN dbo.GameSessions gs ON gs.SessionId = sp.SessionId
    JOIN dbo.Games g ON g.GameId = gs.GameId
    LEFT JOIN dbo.Players inv ON inv.PlayerId = sp.InvitedByPlayerId
    WHERE sp.PlayerId = @PlayerId
      AND sp.Status = 'Invited'
      AND gs.Status = 'InProgress';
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

-- Per-game winrate of everyone active in the session, for the session's game. Calculated live
-- from finished sessions (not from the PlayerGameStats cache).
CREATE OR ALTER FUNCTION dbo.fn_GetSessionGameWinrates (@SessionId INT)
RETURNS TABLE
AS
RETURN
    SELECT
        sp.PlayerId,
        p.Nickname,
        gs.GameId,
        ISNULL(x.Played, 0) AS GamesPlayed,
        ISNULL(x.Wins, 0) AS Wins,
        CAST(CASE WHEN ISNULL(x.Played, 0) = 0 THEN 0 ELSE 100.0 * x.Wins / x.Played END AS DECIMAL(5,2)) AS WinRate
    FROM dbo.SessionParticipants sp
    JOIN dbo.GameSessions gs ON gs.SessionId = sp.SessionId
    JOIN dbo.Players p ON p.PlayerId = sp.PlayerId
    OUTER APPLY (
        SELECT COUNT(*) AS Played, SUM(CAST(h.IsWinner AS INT)) AS Wins
        FROM dbo.SessionParticipants h
        JOIN dbo.GameSessions hs ON hs.SessionId = h.SessionId
        WHERE h.PlayerId = sp.PlayerId
          AND h.Status IN ('Participant', 'Editor')
          AND hs.GameId = gs.GameId
          AND hs.Status = 'Finished'
    ) x
    WHERE sp.SessionId = @SessionId
      AND sp.Status IN ('Participant', 'Editor');
GO

-- Task 2.3. Active participants are walked in placement order (score desc); every @Step-th one is returned.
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
          AND sp.Status IN ('Participant', 'Editor')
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
