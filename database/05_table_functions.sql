USE BoardGameTracker;
GO

CREATE FUNCTION dbo.fn_GetPlayerHistory (@PlayerId INT)
RETURNS TABLE
AS
RETURN
    SELECT
        s.SessionId,
        s.GameId,
        s.GameName,
        s.PlayedAt,
        s.SessionStatus,
        sp.ParticipationStatus,
        sp.Score,
        sp.IsWinner,
        s.ParticipantCount
    FROM dbo.SessionParticipants sp
    JOIN dbo.vw_SessionSummary s ON s.SessionId = sp.SessionId
    WHERE sp.PlayerId = @PlayerId
      AND sp.ParticipationStatus IN ('Participant', 'Editor');
GO

CREATE FUNCTION dbo.fn_GetPlayerInvitations (@PlayerId INT)
RETURNS TABLE
AS
RETURN
    SELECT
        s.SessionId,
        s.GameId,
        s.GameName,
        s.PlayedAt,
        sp.InvitedByPlayerId,
        inviter.Username AS InvitedByUsername,
        s.ParticipantCount,
        s.MaxPlayers
    FROM dbo.SessionParticipants sp
    JOIN dbo.vw_SessionSummary s ON s.SessionId = sp.SessionId
    LEFT JOIN dbo.AppUsers inviter ON inviter.PlayerId = sp.InvitedByPlayerId
    WHERE sp.PlayerId = @PlayerId
      AND sp.ParticipationStatus = 'Invited'
      AND s.SessionStatus <> 'Finished';
GO

CREATE FUNCTION dbo.fn_GetGameLeaderboard (@GameId INT)
RETURNS TABLE
AS
RETURN
    SELECT
        RANK() OVER (ORDER BY pgs.WinRate DESC, pgs.Wins DESC) AS Place,
        pgs.PlayerId,
        u.Username,
        pgs.GamesPlayed,
        pgs.Wins,
        pgs.WinRate
    FROM dbo.PlayerGameStats pgs
    JOIN dbo.AppUsers u ON u.PlayerId = pgs.PlayerId
    WHERE pgs.GameId = @GameId;
GO

CREATE FUNCTION dbo.fn_GetSessionWinRates (@SessionId INT)
RETURNS TABLE
AS
RETURN
    SELECT
        sp.PlayerId,
        u.Username,
        s.GameId,
        ISNULL(r.GamesPlayed, 0) AS GamesPlayed,
        ISNULL(r.Wins, 0) AS Wins,
        ISNULL(r.WinRate, 0) AS WinRate
    FROM dbo.SessionParticipants sp
    JOIN dbo.Sessions s ON s.SessionId = sp.SessionId
    JOIN dbo.AppUsers u ON u.PlayerId = sp.PlayerId
    LEFT JOIN dbo.vw_PlayerGameResults r ON r.PlayerId = sp.PlayerId AND r.GameId = s.GameId
    WHERE sp.SessionId = @SessionId
      AND sp.ParticipationStatus IN ('Participant', 'Editor');
GO

CREATE FUNCTION dbo.fn_GetEveryNthPlayerScore (@SessionId INT, @Step INT)
RETURNS @Result TABLE
(
    Place    INT          NOT NULL,
    PlayerId INT          NOT NULL,
    Username NVARCHAR(50) NOT NULL,
    Score    INT          NULL,
    IsWinner BIT          NOT NULL
)
AS
BEGIN
    IF @Step < 1 OR NOT EXISTS (SELECT 1 FROM dbo.Sessions WHERE SessionId = @SessionId AND SessionStatus = 'Finished')
        RETURN;

    DECLARE @Place INT = 0,
            @PlayerId INT,
            @Username NVARCHAR(50),
            @Score INT,
            @IsWinner BIT;

    DECLARE participant_cursor CURSOR LOCAL FAST_FORWARD FOR
        SELECT sp.PlayerId, u.Username, sp.Score, sp.IsWinner
        FROM dbo.SessionParticipants sp
        JOIN dbo.AppUsers u ON u.PlayerId = sp.PlayerId
        WHERE sp.SessionId = @SessionId
          AND sp.ParticipationStatus IN ('Participant', 'Editor')
        ORDER BY sp.Score DESC, sp.PlayerId;

    OPEN participant_cursor;
    FETCH NEXT FROM participant_cursor INTO @PlayerId, @Username, @Score, @IsWinner;

    WHILE @@FETCH_STATUS = 0
    BEGIN
        SET @Place += 1;

        IF @Place % @Step = 0
            INSERT INTO @Result (Place, PlayerId, Username, Score, IsWinner)
            VALUES (@Place, @PlayerId, @Username, @Score, @IsWinner);

        FETCH NEXT FROM participant_cursor INTO @PlayerId, @Username, @Score, @IsWinner;
    END;

    CLOSE participant_cursor;
    DEALLOCATE participant_cursor;

    RETURN;
END;
GO
