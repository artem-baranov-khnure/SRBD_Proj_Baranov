USE BoardGameTracker;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

DROP PROCEDURE IF EXISTS dbo.usp_AddParticipant;
GO

CREATE OR ALTER PROCEDURE dbo.usp_RegisterUser
    @Username     NVARCHAR(50),
    @PasswordHash NVARCHAR(200),
    @Role         VARCHAR(20) = 'User'
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    BEGIN TRANSACTION;

    INSERT INTO dbo.Players (Nickname) VALUES (@Username);
    DECLARE @PlayerId INT = SCOPE_IDENTITY();

    INSERT INTO dbo.AppUsers (Username, PasswordHash, Role, PlayerId)
    VALUES (@Username, @PasswordHash, @Role, @PlayerId);

    COMMIT TRANSACTION;

    SELECT u.*, p.Nickname FROM dbo.AppUsers u JOIN dbo.Players p ON p.PlayerId = u.PlayerId
    WHERE u.PlayerId = @PlayerId;
END;
GO

-- @ActorPlayerId NULL means a trusted caller (admin / system) and skips the editor check.
CREATE OR ALTER PROCEDURE dbo.usp_AssertSessionEditable
    @SessionId         INT,
    @ActorPlayerId     INT,
    @RequireInProgress BIT = 1
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @Status VARCHAR(20) = (SELECT Status FROM dbo.GameSessions WHERE SessionId = @SessionId);
    IF @Status IS NULL
        THROW 50001, 'Game session not found.', 1;
    IF @ActorPlayerId IS NOT NULL AND dbo.fn_IsSessionEditor(@SessionId, @ActorPlayerId) = 0
        THROW 50020, 'Only editors of this game session can do that.', 1;
    IF @RequireInProgress = 1 AND @Status = 'Finished'
        THROW 50005, 'Game session is finished and cannot be modified.', 1;
END;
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
      AND sp.Status IN ('Participant', 'Editor')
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
        WHERE sp.PlayerId = p.PlayerId
          AND sp.Status IN ('Participant', 'Editor')
          AND gs.Status = 'Finished'
    ) x
    WHERE p.PlayerId = @PlayerId;
END;
GO

-- Task 2.2 (cursor procedure). Every row of the session is visited, so players who left
-- or declined also get their cached stats refreshed.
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
    SELECT sp.PlayerId, p.Nickname, @GameId AS GameId,
           ISNULL(s.GamesPlayed, 0) AS GamesPlayed, ISNULL(s.Wins, 0) AS Wins,
           ISNULL(s.WinRate, 0) AS WinRate, p.WinRate AS OverallWinRate
    FROM dbo.SessionParticipants sp
    JOIN dbo.Players p ON p.PlayerId = sp.PlayerId
    LEFT JOIN dbo.PlayerGameStats s ON s.PlayerId = sp.PlayerId AND s.GameId = @GameId
    WHERE sp.SessionId = @SessionId
      AND sp.Status IN ('Participant', 'Editor');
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
      AND sp.Status IN ('Participant', 'Editor')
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
    @GameId          INT,
    @CreatorPlayerId INT,
    @InvitePlayerIds NVARCHAR(MAX) = NULL,
    @PlayedAt        DATETIME2(0) = NULL,
    @Notes           NVARCHAR(500) = NULL,
    @SessionId       INT = NULL OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE @MaxPlayers INT = (SELECT MaxPlayers FROM dbo.Games WHERE GameId = @GameId);
    IF @MaxPlayers IS NULL
        THROW 50002, 'Game not found.', 1;
    IF NOT EXISTS (SELECT 1 FROM dbo.Players WHERE PlayerId = @CreatorPlayerId)
        THROW 50004, 'Player not found.', 1;

    DECLARE @Invites TABLE (PlayerId INT PRIMARY KEY);
    INSERT INTO @Invites (PlayerId)
    SELECT DISTINCT x.PlayerId
    FROM STRING_SPLIT(ISNULL(@InvitePlayerIds, N''), N',')
    CROSS APPLY (SELECT TRY_CAST(NULLIF(LTRIM(RTRIM(value)), N'') AS INT) AS PlayerId) x
    WHERE x.PlayerId IS NOT NULL
      AND x.PlayerId <> @CreatorPlayerId;

    DECLARE @Count INT = 1 + (SELECT COUNT(*) FROM @Invites);
    IF @Count > @MaxPlayers
    BEGIN
        DECLARE @Msg NVARCHAR(200) = CONCAT(N'This game allows at most ', @MaxPlayers, N' players (you + ', @Count - 1, N' invites).');
        THROW 50003, @Msg, 1;
    END;

    IF EXISTS (SELECT 1 FROM @Invites x WHERE NOT EXISTS (SELECT 1 FROM dbo.Players p WHERE p.PlayerId = x.PlayerId))
        THROW 50004, 'One or more invited players not found.', 1;

    BEGIN TRANSACTION;

    INSERT INTO dbo.GameSessions (GameId, CreatedByPlayerId, PlayedAt, Notes)
    VALUES (@GameId, @CreatorPlayerId, ISNULL(@PlayedAt, SYSUTCDATETIME()), @Notes);

    SET @SessionId = SCOPE_IDENTITY();

    INSERT INTO dbo.SessionParticipants (SessionId, PlayerId, Status)
    VALUES (@SessionId, @CreatorPlayerId, 'Editor');

    INSERT INTO dbo.SessionParticipants (SessionId, PlayerId, Status, InvitedByPlayerId)
    SELECT @SessionId, PlayerId, 'Invited', @CreatorPlayerId FROM @Invites;

    COMMIT TRANSACTION;

    SELECT @SessionId AS SessionId;
END;
GO

CREATE OR ALTER PROCEDURE dbo.usp_UpdateSessionDetails
    @SessionId     INT,
    @PlayedAt      DATETIME2(0),
    @Notes         NVARCHAR(500),
    @ActorPlayerId INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    EXEC dbo.usp_AssertSessionEditable @SessionId, @ActorPlayerId, @RequireInProgress = 0;

    UPDATE dbo.GameSessions SET PlayedAt = @PlayedAt, Notes = @Notes WHERE SessionId = @SessionId;
END;
GO

CREATE OR ALTER PROCEDURE dbo.usp_InvitePlayer
    @SessionId     INT,
    @PlayerId      INT,
    @ActorPlayerId INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    EXEC dbo.usp_AssertSessionEditable @SessionId, @ActorPlayerId;

    IF NOT EXISTS (SELECT 1 FROM dbo.Players WHERE PlayerId = @PlayerId)
        THROW 50004, 'Player not found.', 1;

    DECLARE @Current VARCHAR(20) =
        (SELECT Status FROM dbo.SessionParticipants WHERE SessionId = @SessionId AND PlayerId = @PlayerId);

    IF @Current IS NULL
        INSERT INTO dbo.SessionParticipants (SessionId, PlayerId, Status, InvitedByPlayerId)
        VALUES (@SessionId, @PlayerId, 'Invited', @ActorPlayerId);
    ELSE IF @Current = 'Declined'
        UPDATE dbo.SessionParticipants
        SET Status = 'Invited', InvitedByPlayerId = @ActorPlayerId, UpdatedAt = SYSUTCDATETIME()
        WHERE SessionId = @SessionId AND PlayerId = @PlayerId;
    ELSE
        THROW 50006, 'Player is already invited to or playing in this game session.', 1;
END;
GO

CREATE OR ALTER PROCEDURE dbo.usp_RespondToInvitation
    @SessionId INT,
    @PlayerId  INT,
    @Accept    BIT
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @Status VARCHAR(20) = (SELECT Status FROM dbo.GameSessions WHERE SessionId = @SessionId);
    IF @Status IS NULL
        THROW 50001, 'Game session not found.', 1;
    IF @Status = 'Finished'
        THROW 50005, 'Game session is finished and cannot be modified.', 1;

    UPDATE dbo.SessionParticipants
    SET Status = CASE WHEN @Accept = 1 THEN 'Participant' ELSE 'Declined' END,
        UpdatedAt = SYSUTCDATETIME()
    WHERE SessionId = @SessionId AND PlayerId = @PlayerId AND Status = 'Invited';

    IF @@ROWCOUNT = 0
        THROW 50014, 'There is no pending invitation for this player.', 1;
END;
GO

CREATE OR ALTER PROCEDURE dbo.usp_LeaveSession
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
    WHERE SessionId = @SessionId AND PlayerId = @PlayerId AND Status IN ('Participant', 'Editor');

    IF @@ROWCOUNT = 0
        THROW 50007, 'Player does not participate in this game session.', 1;
END;
GO

CREATE OR ALTER PROCEDURE dbo.usp_RemoveParticipant
    @SessionId     INT,
    @PlayerId      INT,
    @ActorPlayerId INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    EXEC dbo.usp_AssertSessionEditable @SessionId, @ActorPlayerId;

    DELETE FROM dbo.SessionParticipants
    WHERE SessionId = @SessionId AND PlayerId = @PlayerId;

    IF @@ROWCOUNT = 0
        THROW 50007, 'Player does not participate in this game session.', 1;
END;
GO

CREATE OR ALTER PROCEDURE dbo.usp_SetParticipantRole
    @SessionId     INT,
    @PlayerId      INT,
    @Role          VARCHAR(20),
    @ActorPlayerId INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    EXEC dbo.usp_AssertSessionEditable @SessionId, @ActorPlayerId;

    IF @Role NOT IN ('Participant', 'Editor')
        THROW 50016, 'Role must be Participant or Editor.', 1;

    UPDATE dbo.SessionParticipants
    SET Status = @Role, UpdatedAt = SYSUTCDATETIME()
    WHERE SessionId = @SessionId AND PlayerId = @PlayerId AND Status IN ('Participant', 'Editor');

    IF @@ROWCOUNT = 0
        THROW 50007, 'Player does not participate in this game session.', 1;
END;
GO

CREATE OR ALTER PROCEDURE dbo.usp_SetParticipantScore
    @SessionId     INT,
    @PlayerId      INT,
    @Score         INT,
    @ActorPlayerId INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    EXEC dbo.usp_AssertSessionEditable @SessionId, @ActorPlayerId;

    UPDATE dbo.SessionParticipants
    SET Score = @Score, UpdatedAt = SYSUTCDATETIME()
    WHERE SessionId = @SessionId AND PlayerId = @PlayerId AND Status IN ('Participant', 'Editor');

    IF @@ROWCOUNT = 0
        THROW 50007, 'Player does not participate in this game session.', 1;
END;
GO

CREATE OR ALTER PROCEDURE dbo.usp_FinishSession
    @SessionId     INT,
    @ActorPlayerId INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    EXEC dbo.usp_AssertSessionEditable @SessionId, @ActorPlayerId;

    DECLARE @MinPlayers INT =
        (SELECT g.MinPlayers FROM dbo.GameSessions gs JOIN dbo.Games g ON g.GameId = gs.GameId WHERE gs.SessionId = @SessionId);

    IF dbo.fn_GetSessionParticipantCount(@SessionId) < @MinPlayers
    BEGIN
        DECLARE @Msg NVARCHAR(200) = CONCAT(N'At least ', @MinPlayers, N' players must join before the session can be finished.');
        THROW 50008, @Msg, 1;
    END;
    IF EXISTS (SELECT 1 FROM dbo.SessionParticipants
               WHERE SessionId = @SessionId AND Status IN ('Participant', 'Editor') AND Score IS NULL)
        THROW 50011, 'All players must have a score before finishing.', 1;

    BEGIN TRANSACTION;

    UPDATE dbo.SessionParticipants
    SET Status = 'Declined', UpdatedAt = SYSUTCDATETIME()
    WHERE SessionId = @SessionId AND Status = 'Invited';

    UPDATE sp
    SET IsWinner = CASE WHEN sp.Score = m.MaxScore THEN 1 ELSE 0 END
    FROM dbo.SessionParticipants sp
    CROSS JOIN (SELECT MAX(Score) AS MaxScore FROM dbo.SessionParticipants
                WHERE SessionId = @SessionId AND Status IN ('Participant', 'Editor')) m
    WHERE sp.SessionId = @SessionId AND sp.Status IN ('Participant', 'Editor');

    -- Stats are recalculated by trg_GameSessions_AfterStatusChange.
    UPDATE dbo.GameSessions
    SET Status = 'Finished', FinishedAt = SYSUTCDATETIME()
    WHERE SessionId = @SessionId;

    COMMIT TRANSACTION;
END;
GO

CREATE OR ALTER PROCEDURE dbo.usp_ReopenSession
    @SessionId     INT,
    @ActorPlayerId INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    EXEC dbo.usp_AssertSessionEditable @SessionId, @ActorPlayerId, @RequireInProgress = 0;

    IF NOT EXISTS (SELECT 1 FROM dbo.GameSessions WHERE SessionId = @SessionId AND Status = 'Finished')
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
    @SessionId     INT,
    @ActorPlayerId INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    EXEC dbo.usp_AssertSessionEditable @SessionId, @ActorPlayerId, @RequireInProgress = 0;

    DECLARE @GameId INT, @Status VARCHAR(20);
    SELECT @GameId = GameId, @Status = Status FROM dbo.GameSessions WHERE SessionId = @SessionId;

    DECLARE @Affected TABLE (PlayerId INT PRIMARY KEY);
    INSERT INTO @Affected
    SELECT PlayerId FROM dbo.SessionParticipants
    WHERE SessionId = @SessionId AND Status IN ('Participant', 'Editor');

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
