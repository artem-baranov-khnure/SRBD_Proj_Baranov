-- Requires a freshly seeded database: deploy_all.sql, then start the API once (DataSeeder).
-- Seed ids: players admin=1, artem=2, olena=3, max=4, iryna=5, dmytro=6, sofia=7, taras=8;
-- session 6 = finished 7 Wonders (7 players), 11 = in-progress Ticket to Ride (editor olena),
-- 13 = in-progress Catan (editor sofia, artem invited).
USE BoardGameTracker;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET NOCOUNT ON;
GO

PRINT '=== 2.1 fn_GetPlayerMostWonGameId ===';
SELECT u.PlayerId, u.Username, g.Name AS MostWonGame
FROM dbo.AppUsers u
LEFT JOIN dbo.Games g ON g.GameId = dbo.fn_GetPlayerMostWonGameId(u.PlayerId)
ORDER BY u.PlayerId;
GO

PRINT '=== 2.2 usp_RecalculateSessionWinRates (session 1) ===';
EXEC dbo.usp_RecalculateSessionWinRates @SessionId = 1;
GO

PRINT '=== 2.2 missing session -> 50001 ===';
BEGIN TRY
    EXEC dbo.usp_RecalculateSessionWinRates @SessionId = -1;
END TRY
BEGIN CATCH
    SELECT ERROR_NUMBER() AS ErrorNumber, ERROR_MESSAGE() AS ErrorMessage;
END CATCH;
GO

PRINT '=== 2.3 fn_GetEveryNthPlayerScore (session 6, every 2nd / 3rd, unfinished 11) ===';
SELECT * FROM dbo.fn_GetEveryNthPlayerScore(6, 2);
SELECT * FROM dbo.fn_GetEveryNthPlayerScore(6, 3);
SELECT * FROM dbo.fn_GetEveryNthPlayerScore(11, 1);
GO

PRINT '=== 2.4 trigger: deleting the last editor of session 13 -> 50010 ===';
BEGIN TRY
    DELETE FROM dbo.SessionParticipants WHERE SessionId = 13 AND PlayerId = 7;
END TRY
BEGIN CATCH
    SELECT ERROR_NUMBER() AS ErrorNumber, ERROR_MESSAGE() AS ErrorMessage;
END CATCH;
GO

PRINT '=== 2.4 trigger: demoting the last editor -> 50010 ===';
BEGIN TRY
    EXEC dbo.usp_SetParticipantRole @SessionId = 13, @PlayerId = 7, @Role = 'Participant';
END TRY
BEGIN CATCH
    SELECT ERROR_NUMBER() AS ErrorNumber, ERROR_MESSAGE() AS ErrorMessage;
END CATCH;
GO

PRINT '=== 2.4 trigger: removing a non-editor and deleting a whole session are allowed (rolled back) ===';
BEGIN TRANSACTION;
    EXEC dbo.usp_RemoveParticipant @SessionId = 11, @PlayerId = 8;
    SELECT dbo.fn_GetSessionParticipantCount(11) AS Session11Active;
    EXEC dbo.usp_DeleteSession @SessionId = 13;
    SELECT COUNT(*) AS Session13Exists FROM dbo.Sessions WHERE SessionId = 13;
ROLLBACK TRANSACTION;
GO

PRINT '=== invite loop: decline, re-invite, accept, promote, original editor leaves (rolled back) ===';
BEGIN TRANSACTION;
    SELECT * FROM dbo.fn_GetPlayerInvitations(2);
    EXEC dbo.usp_RespondToInvitation @SessionId = 13, @PlayerId = 2, @Accept = 0;
    EXEC dbo.usp_InvitePlayer @SessionId = 13, @PlayerId = 2, @ActorPlayerId = 7;
    EXEC dbo.usp_RespondToInvitation @SessionId = 13, @PlayerId = 2, @Accept = 1;
    EXEC dbo.usp_SetParticipantRole @SessionId = 13, @PlayerId = 2, @Role = 'Editor', @ActorPlayerId = 7;
    EXEC dbo.usp_LeaveSession @SessionId = 13, @PlayerId = 7;
    SELECT PlayerId, ParticipationStatus FROM dbo.SessionParticipants WHERE SessionId = 13;
ROLLBACK TRANSACTION;
GO

PRINT '=== non-editor actor -> 50020 ===';
BEGIN TRY
    EXEC dbo.usp_SetParticipantScore @SessionId = 11, @PlayerId = 2, @Score = 10, @ActorPlayerId = 2;
END TRY
BEGIN CATCH
    SELECT ERROR_NUMBER() AS ErrorNumber, ERROR_MESSAGE() AS ErrorMessage;
END CATCH;
GO

PRINT '=== max players (Catan = 4): too many invites -> 50013 ===';
BEGIN TRY
    INSERT INTO dbo.SessionParticipants (SessionId, PlayerId, ParticipationStatus) VALUES (13, 3, 'Invited'), (13, 4, 'Invited'), (13, 5, 'Invited');
END TRY
BEGIN CATCH
    SELECT ERROR_NUMBER() AS ErrorNumber, ERROR_MESSAGE() AS ErrorMessage;
END CATCH;
GO

PRINT '=== score on a non-active row violates CK_SessionParticipants_ActiveOnly -> 547 ===';
BEGIN TRY
    UPDATE dbo.SessionParticipants SET Score = 5 WHERE SessionId = 13 AND PlayerId = 2;
END TRY
BEGIN CATCH
    SELECT ERROR_NUMBER() AS ErrorNumber, ERROR_MESSAGE() AS ErrorMessage;
END CATCH;
GO

PRINT '=== scalar / table functions ===';
SELECT u.Username,
       dbo.fn_GetPlayerWinRate(u.PlayerId, NULL) AS OverallWinRate,
       dbo.fn_GetPlayerWinRate(u.PlayerId, 1) AS CatanWinRate
FROM dbo.AppUsers u;
SELECT * FROM dbo.fn_GetPlayerHistory(2) ORDER BY PlayedAt;
SELECT * FROM dbo.fn_GetGameLeaderboard(1) ORDER BY Place;
SELECT * FROM dbo.fn_GetSessionWinRates(11);
GO

PRINT '=== finish flow with pending invite auto-declined and trigger recalculation (rolled back) ===';
BEGIN TRANSACTION;
    EXEC dbo.usp_InvitePlayer @SessionId = 11, @PlayerId = 5, @ActorPlayerId = 3;
    EXEC dbo.usp_SetParticipantScore @SessionId = 11, @PlayerId = 2, @Score = 120, @ActorPlayerId = 3;
    EXEC dbo.usp_SetParticipantScore @SessionId = 11, @PlayerId = 3, @Score = 90, @ActorPlayerId = 3;
    EXEC dbo.usp_SetParticipantScore @SessionId = 11, @PlayerId = 8, @Score = 101, @ActorPlayerId = 3;
    EXEC dbo.usp_FinishSession @SessionId = 11, @ActorPlayerId = 3;
    SELECT PlayerId, ParticipationStatus, Score, IsWinner FROM dbo.SessionParticipants WHERE SessionId = 11;
    SELECT * FROM dbo.fn_GetGameLeaderboard(3) ORDER BY Place;
    EXEC dbo.usp_ReopenSession @SessionId = 11, @ActorPlayerId = 3;
    SELECT * FROM dbo.fn_GetGameLeaderboard(3) ORDER BY Place;
ROLLBACK TRANSACTION;
GO

PRINT '=== finishing with missing scores -> 50011 ===';
BEGIN TRY
    EXEC dbo.usp_FinishSession @SessionId = 11;
END TRY
BEGIN CATCH
    SELECT ERROR_NUMBER() AS ErrorNumber, ERROR_MESSAGE() AS ErrorMessage;
END CATCH;
GO

PRINT '=== usp_RecalculateAllStats ===';
EXEC dbo.usp_RecalculateAllStats;
GO
