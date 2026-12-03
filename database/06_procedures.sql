USE BoardGameTracker;
GO

CREATE PROCEDURE dbo.usp_RegisterUser
    @Username     NVARCHAR(50),
    @PasswordHash NVARCHAR(200),
    @UserRole     VARCHAR(20) = 'User'
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE @PlayerId INT;

    BEGIN TRY
        BEGIN TRANSACTION;

        INSERT INTO dbo.Players DEFAULT VALUES;
        SET @PlayerId = SCOPE_IDENTITY();

        INSERT INTO dbo.AppUsers (Username, PasswordHash, UserRole, PlayerId)
        VALUES (@Username, @PasswordHash, @UserRole, @PlayerId);

        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0
            ROLLBACK TRANSACTION;

        IF ERROR_NUMBER() IN (2601, 2627)
            THROW 50015, N'Це ім’я вже зайняте.', 1;

        THROW;
    END CATCH;

    SELECT * FROM dbo.AppUsers WHERE PlayerId = @PlayerId;
END;
GO

CREATE PROCEDURE dbo.usp_DeletePlayer
    @PlayerId INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    IF NOT EXISTS (SELECT 1 FROM dbo.Players WHERE PlayerId = @PlayerId)
        THROW 50004, N'Гравця не знайдено.', 1;

    BEGIN TRY
        DELETE FROM dbo.Players WHERE PlayerId = @PlayerId;
    END TRY
    BEGIN CATCH
        IF ERROR_NUMBER() = 547
            THROW 50018, N'Гравець уже грав у партіях, тому його не можна видалити.', 1;

        THROW;
    END CATCH;
END;
GO

CREATE PROCEDURE dbo.usp_DeleteGame
    @GameId INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    IF NOT EXISTS (SELECT 1 FROM dbo.Games WHERE GameId = @GameId)
        THROW 50002, N'Гру не знайдено.', 1;

    BEGIN TRY
        DELETE FROM dbo.Games WHERE GameId = @GameId;
    END TRY
    BEGIN CATCH
        IF ERROR_NUMBER() = 547
            THROW 50017, N'У цю гру вже грали, тому її не можна видалити.', 1;

        THROW;
    END CATCH;
END;
GO

CREATE PROCEDURE dbo.usp_RecalculatePlayerStats
    @PlayerId INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    BEGIN TRANSACTION;

    DELETE FROM dbo.PlayerGameStats
    WHERE @PlayerId IS NULL OR PlayerId = @PlayerId;

    INSERT INTO dbo.PlayerGameStats (PlayerId, GameId, GamesPlayed, Wins, WinRate)
    SELECT PlayerId, GameId, GamesPlayed, Wins, WinRate
    FROM dbo.vw_PlayerGameResults
    WHERE @PlayerId IS NULL OR PlayerId = @PlayerId;

    UPDATE p
    SET GamesPlayed = ISNULL(t.GamesPlayed, 0),
        Wins        = ISNULL(t.Wins, 0),
        WinRate     = ISNULL(CAST(100.0 * t.Wins / t.GamesPlayed AS DECIMAL(5,2)), 0)
    FROM dbo.Players p
    LEFT JOIN (
        SELECT PlayerId, SUM(GamesPlayed) AS GamesPlayed, SUM(Wins) AS Wins
        FROM dbo.PlayerGameStats
        GROUP BY PlayerId
    ) t ON t.PlayerId = p.PlayerId
    WHERE @PlayerId IS NULL OR p.PlayerId = @PlayerId;

    COMMIT TRANSACTION;
END;
GO

CREATE PROCEDURE dbo.usp_RecalculateAllStats
AS
BEGIN
    SET NOCOUNT ON;

    EXEC dbo.usp_RecalculatePlayerStats @PlayerId = NULL;

    SELECT * FROM dbo.vw_PlayerOverallStats;
END;
GO

CREATE PROCEDURE dbo.usp_RecalculateSessionWinRates
    @SessionId INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    IF NOT EXISTS (SELECT 1 FROM dbo.Sessions WHERE SessionId = @SessionId)
        THROW 50001, N'Партію не знайдено.', 1;

    DECLARE @PlayerId INT;

    BEGIN TRY
        BEGIN TRANSACTION;

        DECLARE participant_cursor CURSOR LOCAL FAST_FORWARD FOR
            SELECT PlayerId
            FROM dbo.SessionParticipants
            WHERE SessionId = @SessionId;

        OPEN participant_cursor;
        FETCH NEXT FROM participant_cursor INTO @PlayerId;

        WHILE @@FETCH_STATUS = 0
        BEGIN
            EXEC dbo.usp_RecalculatePlayerStats @PlayerId = @PlayerId;
            FETCH NEXT FROM participant_cursor INTO @PlayerId;
        END;

        CLOSE participant_cursor;
        DEALLOCATE participant_cursor;

        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0
            ROLLBACK TRANSACTION;

        THROW;
    END CATCH;

    SELECT
        sp.PlayerId,
        u.Username,
        s.GameId,
        ISNULL(pgs.GamesPlayed, 0) AS GamesPlayed,
        ISNULL(pgs.Wins, 0) AS Wins,
        ISNULL(pgs.WinRate, 0) AS WinRate,
        p.WinRate AS OverallWinRate
    FROM dbo.SessionParticipants sp
    JOIN dbo.Sessions s ON s.SessionId = sp.SessionId
    JOIN dbo.Players p ON p.PlayerId = sp.PlayerId
    JOIN dbo.AppUsers u ON u.PlayerId = sp.PlayerId
    LEFT JOIN dbo.PlayerGameStats pgs ON pgs.PlayerId = sp.PlayerId AND pgs.GameId = s.GameId
    WHERE sp.SessionId = @SessionId
      AND sp.ParticipationStatus IN ('Participant', 'Editor');
END;
GO

CREATE PROCEDURE dbo.usp_AssertSessionEditable
    @SessionId         INT,
    @ActorPlayerId     INT = NULL,
    @RequireInProgress BIT = 1
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @SessionStatus VARCHAR(20) = (SELECT SessionStatus FROM dbo.Sessions WHERE SessionId = @SessionId);

    IF @SessionStatus IS NULL
        THROW 50001, N'Партію не знайдено.', 1;

    IF @ActorPlayerId IS NOT NULL AND dbo.fn_IsSessionEditor(@SessionId, @ActorPlayerId) = 0
        THROW 50020, N'Це можуть робити лише редактори партії.', 1;

    IF @RequireInProgress = 1 AND @SessionStatus = 'Finished'
        THROW 50005, N'Партію завершено, її не можна змінювати.', 1;
END;
GO

CREATE PROCEDURE dbo.usp_CreateSession
    @GameId            INT,
    @CreatedByPlayerId INT,
    @InvitePlayerIds   NVARCHAR(MAX) = NULL,
    @PlayedAt          DATETIME2(0) = NULL,
    @Notes             NVARCHAR(500) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    IF NOT EXISTS (SELECT 1 FROM dbo.Games WHERE GameId = @GameId)
        THROW 50002, N'Гру не знайдено.', 1;

    DECLARE @Invites TABLE (PlayerId INT PRIMARY KEY);

    INSERT INTO @Invites (PlayerId)
    SELECT DISTINCT CAST(value AS INT)
    FROM STRING_SPLIT(@InvitePlayerIds, ',')
    WHERE value <> ''
      AND CAST(value AS INT) <> @CreatedByPlayerId;

    IF NOT EXISTS (SELECT 1 FROM dbo.Players WHERE PlayerId = @CreatedByPlayerId)
       OR EXISTS (SELECT 1 FROM @Invites i WHERE NOT EXISTS (SELECT 1 FROM dbo.Players p WHERE p.PlayerId = i.PlayerId))
        THROW 50004, N'Гравця не знайдено.', 1;

    DECLARE @SessionId INT;

    BEGIN TRY
        BEGIN TRANSACTION;

        INSERT INTO dbo.Sessions (GameId, CreatedByPlayerId, PlayedAt, Notes)
        VALUES (@GameId, @CreatedByPlayerId, ISNULL(@PlayedAt, SYSUTCDATETIME()), @Notes);

        SET @SessionId = SCOPE_IDENTITY();

        INSERT INTO dbo.SessionParticipants (SessionId, PlayerId, ParticipationStatus)
        VALUES (@SessionId, @CreatedByPlayerId, 'Editor');

        INSERT INTO dbo.SessionParticipants (SessionId, PlayerId, ParticipationStatus, InvitedByPlayerId)
        SELECT @SessionId, PlayerId, 'Invited', @CreatedByPlayerId
        FROM @Invites;

        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0
            ROLLBACK TRANSACTION;

        THROW;
    END CATCH;

    SELECT @SessionId AS SessionId;
END;
GO

CREATE PROCEDURE dbo.usp_UpdateSessionDetails
    @SessionId     INT,
    @PlayedAt      DATETIME2(0),
    @Notes         NVARCHAR(500),
    @ActorPlayerId INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    EXEC dbo.usp_AssertSessionEditable @SessionId, @ActorPlayerId, @RequireInProgress = 0;

    UPDATE dbo.Sessions
    SET PlayedAt = @PlayedAt,
        Notes = @Notes
    WHERE SessionId = @SessionId;
END;
GO

CREATE PROCEDURE dbo.usp_InvitePlayer
    @SessionId     INT,
    @PlayerId      INT,
    @ActorPlayerId INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    EXEC dbo.usp_AssertSessionEditable @SessionId, @ActorPlayerId;

    IF NOT EXISTS (SELECT 1 FROM dbo.Players WHERE PlayerId = @PlayerId)
        THROW 50004, N'Гравця не знайдено.', 1;

    DECLARE @ParticipationStatus VARCHAR(20) = (
        SELECT ParticipationStatus
        FROM dbo.SessionParticipants
        WHERE SessionId = @SessionId AND PlayerId = @PlayerId
    );

    IF @ParticipationStatus IS NULL
        INSERT INTO dbo.SessionParticipants (SessionId, PlayerId, ParticipationStatus, InvitedByPlayerId)
        VALUES (@SessionId, @PlayerId, 'Invited', @ActorPlayerId);
    ELSE IF @ParticipationStatus = 'Declined'
        UPDATE dbo.SessionParticipants
        SET ParticipationStatus = 'Invited',
            InvitedByPlayerId = @ActorPlayerId
        WHERE SessionId = @SessionId AND PlayerId = @PlayerId;
    ELSE
        THROW 50006, N'Гравця вже запрошено або він уже в цій партії.', 1;
END;
GO

CREATE PROCEDURE dbo.usp_RespondToInvitation
    @SessionId INT,
    @PlayerId  INT,
    @Accept    BIT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    EXEC dbo.usp_AssertSessionEditable @SessionId;

    UPDATE dbo.SessionParticipants
    SET ParticipationStatus = CASE WHEN @Accept = 1 THEN 'Participant' ELSE 'Declined' END
    WHERE SessionId = @SessionId
      AND PlayerId = @PlayerId
      AND ParticipationStatus = 'Invited';

    IF @@ROWCOUNT = 0
        THROW 50014, N'Для цього гравця немає запрошення.', 1;
END;
GO

CREATE PROCEDURE dbo.usp_LeaveSession
    @SessionId INT,
    @PlayerId  INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    EXEC dbo.usp_AssertSessionEditable @SessionId;

    DELETE FROM dbo.SessionParticipants
    WHERE SessionId = @SessionId
      AND PlayerId = @PlayerId
      AND ParticipationStatus IN ('Participant', 'Editor');

    IF @@ROWCOUNT = 0
        THROW 50007, N'Гравець не бере участі в цій партії.', 1;
END;
GO

CREATE PROCEDURE dbo.usp_RemoveParticipant
    @SessionId     INT,
    @PlayerId      INT,
    @ActorPlayerId INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    EXEC dbo.usp_AssertSessionEditable @SessionId, @ActorPlayerId;

    DELETE FROM dbo.SessionParticipants
    WHERE SessionId = @SessionId
      AND PlayerId = @PlayerId;

    IF @@ROWCOUNT = 0
        THROW 50007, N'Гравець не бере участі в цій партії.', 1;
END;
GO

CREATE PROCEDURE dbo.usp_SetParticipationStatus
    @SessionId           INT,
    @PlayerId            INT,
    @ParticipationStatus VARCHAR(20),
    @ActorPlayerId       INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    EXEC dbo.usp_AssertSessionEditable @SessionId, @ActorPlayerId;

    IF @ParticipationStatus NOT IN ('Participant', 'Editor')
        THROW 50016, N'Гравця можна зробити лише учасником або редактором.', 1;

    UPDATE dbo.SessionParticipants
    SET ParticipationStatus = @ParticipationStatus
    WHERE SessionId = @SessionId
      AND PlayerId = @PlayerId
      AND ParticipationStatus IN ('Participant', 'Editor');

    IF @@ROWCOUNT = 0
        THROW 50007, N'Гравець не бере участі в цій партії.', 1;
END;
GO

CREATE PROCEDURE dbo.usp_SetParticipantScore
    @SessionId     INT,
    @PlayerId      INT,
    @Score         INT,
    @ActorPlayerId INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    EXEC dbo.usp_AssertSessionEditable @SessionId, @ActorPlayerId;

    UPDATE dbo.SessionParticipants
    SET Score = @Score
    WHERE SessionId = @SessionId
      AND PlayerId = @PlayerId
      AND ParticipationStatus IN ('Participant', 'Editor');

    IF @@ROWCOUNT = 0
        THROW 50007, N'Гравець не бере участі в цій партії.', 1;
END;
GO

CREATE PROCEDURE dbo.usp_FinishSession
    @SessionId     INT,
    @ActorPlayerId INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    EXEC dbo.usp_AssertSessionEditable @SessionId, @ActorPlayerId;

    DECLARE @MinPlayers INT = (
        SELECT g.MinPlayers
        FROM dbo.Sessions s
        JOIN dbo.Games g ON g.GameId = s.GameId
        WHERE s.SessionId = @SessionId
    );

    IF dbo.fn_GetSessionParticipantCount(@SessionId) < @MinPlayers
    BEGIN
        DECLARE @Message NVARCHAR(200) = CONCAT(N'Щоб завершити партію, потрібно щонайменше ', @MinPlayers, N' гравців.');
        THROW 50008, @Message, 1;
    END;

    IF EXISTS (
        SELECT 1
        FROM dbo.SessionParticipants
        WHERE SessionId = @SessionId
          AND ParticipationStatus IN ('Participant', 'Editor')
          AND Score IS NULL
    )
        THROW 50011, N'Перед завершенням усі гравці мають отримати рахунок.', 1;

    DECLARE @TopScore INT = (
        SELECT MAX(Score)
        FROM dbo.SessionParticipants
        WHERE SessionId = @SessionId
          AND ParticipationStatus IN ('Participant', 'Editor')
    );

    BEGIN TRY
        BEGIN TRANSACTION;

        UPDATE dbo.SessionParticipants
        SET ParticipationStatus = 'Declined'
        WHERE SessionId = @SessionId
          AND ParticipationStatus = 'Invited';

        UPDATE dbo.SessionParticipants
        SET IsWinner = CASE WHEN Score = @TopScore THEN 1 ELSE 0 END
        WHERE SessionId = @SessionId
          AND ParticipationStatus IN ('Participant', 'Editor');

        UPDATE dbo.Sessions
        SET SessionStatus = 'Finished',
            FinishedAt = SYSUTCDATETIME()
        WHERE SessionId = @SessionId;

        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0
            ROLLBACK TRANSACTION;

        THROW;
    END CATCH;
END;
GO

CREATE PROCEDURE dbo.usp_ReopenSession
    @SessionId     INT,
    @ActorPlayerId INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    EXEC dbo.usp_AssertSessionEditable @SessionId, @ActorPlayerId, @RequireInProgress = 0;

    IF NOT EXISTS (SELECT 1 FROM dbo.Sessions WHERE SessionId = @SessionId AND SessionStatus = 'Finished')
        THROW 50012, N'Партію ще не завершено.', 1;

    BEGIN TRY
        BEGIN TRANSACTION;

        UPDATE dbo.SessionParticipants
        SET IsWinner = 0
        WHERE SessionId = @SessionId;

        UPDATE dbo.Sessions
        SET SessionStatus = 'InProgress',
            FinishedAt = NULL
        WHERE SessionId = @SessionId;

        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0
            ROLLBACK TRANSACTION;

        THROW;
    END CATCH;
END;
GO

CREATE PROCEDURE dbo.usp_DeleteSession
    @SessionId     INT,
    @ActorPlayerId INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    EXEC dbo.usp_AssertSessionEditable @SessionId, @ActorPlayerId, @RequireInProgress = 0;

    DECLARE @Players TABLE (PlayerId INT PRIMARY KEY);

    INSERT INTO @Players (PlayerId)
    SELECT PlayerId
    FROM dbo.SessionParticipants
    WHERE SessionId = @SessionId;

    DECLARE @PlayerId INT;

    BEGIN TRY
        BEGIN TRANSACTION;

        DELETE FROM dbo.Sessions
        WHERE SessionId = @SessionId;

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

        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0
            ROLLBACK TRANSACTION;

        THROW;
    END CATCH;
END;
GO
