USE BoardGameTracker;
GO

-- ЛР1, завдання 2
SELECT dbo.fn_GetPlayerMostWonGameId(2) AS MostWonGameId;

-- ПР3
SELECT * FROM dbo.fn_GetEveryNthPlayerScore(6, 2);

-- ЛР1, завдання 11 і тригер trg_Sessions_RecalculateStats
SELECT PlayerId, GamesPlayed, Wins, WinRate FROM dbo.Players WHERE PlayerId IN (2, 4);

EXEC dbo.usp_ReopenSession @SessionId = 6;

SELECT PlayerId, GamesPlayed, Wins, WinRate FROM dbo.Players WHERE PlayerId IN (2, 4);

EXEC dbo.usp_FinishSession @SessionId = 6;

SELECT PlayerId, Score, IsWinner FROM dbo.SessionParticipants WHERE SessionId = 6 ORDER BY Score DESC;
SELECT PlayerId, GamesPlayed, Wins, WinRate FROM dbo.Players WHERE PlayerId IN (2, 4);

-- Тригер trg_Sessions_Audit
UPDATE dbo.Sessions SET Notes = Notes WHERE GameId = 1;

SELECT TOP (5) * FROM dbo.SessionAudit ORDER BY AuditId DESC;
GO

-- ЛР2, завдання 2: тригер trg_SessionParticipants_KeepLastEditor
UPDATE dbo.SessionParticipants SET ParticipationStatus = 'Participant' WHERE SessionId = 17 AND PlayerId = 3;
GO

DELETE FROM dbo.SessionParticipants WHERE SessionId = 17 AND PlayerId = 3;
GO

-- Тригер trg_SessionParticipants_MaxPlayers
INSERT INTO dbo.SessionParticipants (SessionId, PlayerId) VALUES (17, 5), (17, 6);
GO
