USE BoardGameTracker;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

-- Task 2.1. Ties: more recent win first, then lower GameId.
CREATE OR ALTER FUNCTION dbo.fn_GetPlayerMostWonGameId (@PlayerId INT)
RETURNS INT
AS
BEGIN
    DECLARE @GameId INT;

    SELECT TOP (1) @GameId = gs.GameId
    FROM dbo.SessionParticipants sp
    JOIN dbo.Sessions gs ON gs.SessionId = sp.SessionId
    WHERE sp.PlayerId = @PlayerId
      AND sp.ParticipationStatus IN ('Participant', 'Editor')
      AND sp.IsWinner = 1
      AND gs.Status = 'Finished'
    GROUP BY gs.GameId
    ORDER BY COUNT(*) DESC, MAX(gs.FinishedAt) DESC, gs.GameId;

    RETURN @GameId;
END;
GO

-- @GameId NULL = across all games.
CREATE OR ALTER FUNCTION dbo.fn_GetPlayerWinRate (@PlayerId INT, @GameId INT = NULL)
RETURNS DECIMAL(5,2)
AS
BEGIN
    DECLARE @Played INT, @Wins INT;

    SELECT @Played = COUNT(*),
           @Wins = SUM(CAST(sp.IsWinner AS INT))
    FROM dbo.SessionParticipants sp
    JOIN dbo.Sessions gs ON gs.SessionId = sp.SessionId
    WHERE sp.PlayerId = @PlayerId
      AND sp.ParticipationStatus IN ('Participant', 'Editor')
      AND gs.Status = 'Finished'
      AND (@GameId IS NULL OR gs.GameId = @GameId);

    IF @Played = 0
        RETURN 0;

    RETURN CAST(100.0 * @Wins / @Played AS DECIMAL(5,2));
END;
GO

CREATE OR ALTER FUNCTION dbo.fn_GetSessionParticipantCount (@SessionId INT)
RETURNS INT
AS
BEGIN
    RETURN (SELECT COUNT(*) FROM dbo.SessionParticipants
            WHERE SessionId = @SessionId AND ParticipationStatus IN ('Participant', 'Editor'));
END;
GO

CREATE OR ALTER FUNCTION dbo.fn_IsSessionEditor (@SessionId INT, @PlayerId INT)
RETURNS BIT
AS
BEGIN
    RETURN CASE WHEN EXISTS (SELECT 1 FROM dbo.SessionParticipants
                             WHERE SessionId = @SessionId AND PlayerId = @PlayerId AND ParticipationStatus = 'Editor')
                THEN 1 ELSE 0 END;
END;
GO
