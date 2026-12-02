USE BoardGameTracker;
GO

CREATE FUNCTION dbo.fn_GetPlayerMostWonGameId (@PlayerId INT)
RETURNS INT
AS
BEGIN
    DECLARE @GameId INT;

    SELECT TOP (1) @GameId = s.GameId
    FROM dbo.SessionParticipants sp
    JOIN dbo.Sessions s ON s.SessionId = sp.SessionId
    WHERE sp.PlayerId = @PlayerId
      AND sp.IsWinner = 1
      AND s.SessionStatus = 'Finished'
    GROUP BY s.GameId
    ORDER BY COUNT(*) DESC, MAX(s.FinishedAt) DESC, s.GameId;

    RETURN @GameId;
END;
GO

CREATE FUNCTION dbo.fn_GetPlayerWinRate (@PlayerId INT, @GameId INT = NULL)
RETURNS DECIMAL(5,2)
AS
BEGIN
    DECLARE @GamesPlayed INT, @Wins INT;

    SELECT @GamesPlayed = SUM(GamesPlayed), @Wins = SUM(Wins)
    FROM dbo.vw_PlayerGameResults
    WHERE PlayerId = @PlayerId
      AND (@GameId IS NULL OR GameId = @GameId);

    IF @GamesPlayed IS NULL
        RETURN 0;

    RETURN CAST(100.0 * @Wins / @GamesPlayed AS DECIMAL(5,2));
END;
GO

CREATE FUNCTION dbo.fn_GetSessionParticipantCount (@SessionId INT)
RETURNS INT
AS
BEGIN
    RETURN (
        SELECT COUNT(*)
        FROM dbo.SessionParticipants
        WHERE SessionId = @SessionId
          AND ParticipationStatus IN ('Participant', 'Editor')
    );
END;
GO

CREATE FUNCTION dbo.fn_IsSessionEditor (@SessionId INT, @PlayerId INT)
RETURNS BIT
AS
BEGIN
    IF EXISTS (
        SELECT 1
        FROM dbo.SessionParticipants
        WHERE SessionId = @SessionId
          AND PlayerId = @PlayerId
          AND ParticipationStatus = 'Editor'
    )
        RETURN 1;

    RETURN 0;
END;
GO
