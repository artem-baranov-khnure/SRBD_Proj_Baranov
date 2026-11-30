USE BoardGameTracker;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET NOCOUNT ON;
GO

PRINT '=== 2.1 fn_GetPlayerMostWonGameId ===';
SELECT p.PlayerId, p.Nickname, dbo.fn_GetPlayerMostWonGameId(p.PlayerId) AS MostWonGameId, g.Name AS MostWonGame
FROM dbo.Players p
LEFT JOIN dbo.Games g ON g.GameId = dbo.fn_GetPlayerMostWonGameId(p.PlayerId)
ORDER BY p.PlayerId;
GO

PRINT '=== 2.2 usp_RecalculateWinratesForSession (session 1) ===';
EXEC dbo.usp_RecalculateWinratesForSession @SessionId = 1;
GO

PRINT '=== 2.2 missing session -> error 50001 ===';
BEGIN TRY
    EXEC dbo.usp_RecalculateWinratesForSession @SessionId = -1;
END TRY
BEGIN CATCH
    SELECT ERROR_NUMBER() AS ErrorNumber, ERROR_MESSAGE() AS ErrorMessage;
END CATCH;
GO

PRINT '=== 2.3 fn_GetEveryNthPlayerScore (session 6, every 2nd) ===';
SELECT * FROM dbo.fn_GetEveryNthPlayerScore(6, 2);
PRINT '=== 2.3 every 3rd ===';
SELECT * FROM dbo.fn_GetEveryNthPlayerScore(6, 3);
PRINT '=== 2.3 unfinished session 10 -> empty ===';
SELECT * FROM dbo.fn_GetEveryNthPlayerScore(10, 1);
GO

PRINT '=== 2.4 trigger: removing last participants of session 9 -> error 50010 ===';
BEGIN TRY
    DELETE FROM dbo.SessionParticipants WHERE SessionId = 9;
END TRY
BEGIN CATCH
    SELECT ERROR_NUMBER() AS ErrorNumber, ERROR_MESSAGE() AS ErrorMessage;
END CATCH;
SELECT dbo.fn_GetSessionParticipantCount(9) AS Session9ParticipantsAfter;
GO

PRINT '=== 2.4 trigger: removing a non-last participant is allowed (rolled back) ===';
BEGIN TRANSACTION;
    EXEC dbo.usp_RemoveParticipant @SessionId = 10, @PlayerId = 7;
    SELECT dbo.fn_GetSessionParticipantCount(10) AS Session10ParticipantsInsideTran;
ROLLBACK TRANSACTION;
GO

PRINT '=== 2.4 trigger: deleting a whole session is allowed (rolled back) ===';
BEGIN TRANSACTION;
    EXEC dbo.usp_DeleteSession @SessionId = 10;
    SELECT COUNT(*) AS Session10Exists FROM dbo.GameSessions WHERE SessionId = 10;
ROLLBACK TRANSACTION;
GO

PRINT '=== trigger: max players exceeded -> error 50013 ===';
BEGIN TRY
    INSERT INTO dbo.SessionParticipants (SessionId, PlayerId) VALUES (9, 1), (9, 2), (9, 4);
END TRY
BEGIN CATCH
    SELECT ERROR_NUMBER() AS ErrorNumber, ERROR_MESSAGE() AS ErrorMessage;
END CATCH;
GO

PRINT '=== scalar functions ===';
SELECT p.Nickname,
       dbo.fn_GetPlayerWinRate(p.PlayerId, NULL) AS OverallWinRate,
       dbo.fn_GetPlayerWinRate(p.PlayerId, 1) AS CatanWinRate
FROM dbo.Players p;
GO

PRINT '=== table functions ===';
SELECT * FROM dbo.fn_GetPlayerHistory(1) ORDER BY PlayedAt;
SELECT * FROM dbo.fn_GetGameLeaderboard(1) ORDER BY [Rank];
GO

PRINT '=== finish / reopen flow with trigger recalculation (rolled back) ===';
BEGIN TRANSACTION;
    EXEC dbo.usp_SetParticipantScore @SessionId = 10, @PlayerId = 1, @Score = 120;
    EXEC dbo.usp_SetParticipantScore @SessionId = 10, @PlayerId = 2, @Score = 90;
    EXEC dbo.usp_SetParticipantScore @SessionId = 10, @PlayerId = 7, @Score = 101;
    EXEC dbo.usp_FinishSession @SessionId = 10;
    SELECT * FROM dbo.vw_SessionSummary WHERE SessionId = 10;
    SELECT * FROM dbo.fn_GetGameLeaderboard(3) ORDER BY [Rank];
    EXEC dbo.usp_ReopenSession @SessionId = 10;
    SELECT * FROM dbo.fn_GetGameLeaderboard(3) ORDER BY [Rank];
ROLLBACK TRANSACTION;
GO

PRINT '=== finishing with missing scores -> error 50011 ===';
BEGIN TRY
    EXEC dbo.usp_FinishSession @SessionId = 10;
END TRY
BEGIN CATCH
    SELECT ERROR_NUMBER() AS ErrorNumber, ERROR_MESSAGE() AS ErrorMessage;
END CATCH;
GO

PRINT '=== usp_RecalculateAllStats ===';
EXEC dbo.usp_RecalculateAllStats;
GO
