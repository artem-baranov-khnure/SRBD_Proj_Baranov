USE BoardGameTracker;
GO

-- ЛР1, завдання 2
SELECT s.GameId, g.Name, COUNT(*) AS GamesPlayed, SUM(CAST(sp.IsWinner AS INT)) AS Wins,
       MAX(CASE WHEN sp.IsWinner = 1 THEN s.PlayedAt END) AS LastWinPlayedAt
FROM dbo.SessionParticipants sp
JOIN dbo.Sessions s ON s.SessionId = sp.SessionId
JOIN dbo.Games g ON g.GameId = s.GameId
WHERE sp.PlayerId = 2
  AND s.SessionStatus = 'Finished'
  AND sp.ParticipationStatus IN ('Participant', 'Editor')
GROUP BY s.GameId, g.Name
ORDER BY Wins DESC, LastWinPlayedAt DESC;

SELECT dbo.fn_GetPlayerMostWonGameId(2) AS MostWonGameId;

-- ПР3
SELECT sp.PlayerId, u.Username, sp.Score, sp.IsWinner
FROM dbo.SessionParticipants sp
JOIN dbo.AppUsers u ON u.PlayerId = sp.PlayerId
WHERE sp.SessionId = 6
ORDER BY sp.Score DESC, sp.PlayerId;

SELECT * FROM dbo.fn_GetEveryNthPlayerScore(6, 2);

-- ЛР1, завдання 11 і тригер trg_Sessions_RecalculateStats
SELECT s.SessionId, s.SessionStatus, g.Name, g.MinPlayers, sp.PlayerId, sp.ParticipationStatus, sp.Score, sp.IsWinner
FROM dbo.Sessions s
JOIN dbo.Games g ON g.GameId = s.GameId
JOIN dbo.SessionParticipants sp ON sp.SessionId = s.SessionId
WHERE s.SessionId = 6
ORDER BY sp.Score DESC;

SELECT PlayerId, GamesPlayed, Wins, WinRate FROM dbo.Players WHERE PlayerId IN (2, 4);

EXEC dbo.usp_ReopenSession @SessionId = 6;

SELECT PlayerId, GamesPlayed, Wins, WinRate FROM dbo.Players WHERE PlayerId IN (2, 4);

EXEC dbo.usp_FinishSession @SessionId = 6;

SELECT PlayerId, Score, IsWinner FROM dbo.SessionParticipants WHERE SessionId = 6 ORDER BY Score DESC;
SELECT PlayerId, GamesPlayed, Wins, WinRate FROM dbo.Players WHERE PlayerId IN (2, 4);

-- Тригер trg_Sessions_Audit
SELECT SessionId, GameId, SessionStatus, Notes FROM dbo.Sessions WHERE GameId = 1;

UPDATE dbo.Sessions SET Notes = Notes WHERE GameId = 1;

SELECT TOP (5) * FROM dbo.SessionAudit ORDER BY AuditId DESC;

-- ЛР2, завдання 2 і тригер trg_SessionParticipants_MaxPlayers
SELECT sp.SessionId, g.Name, g.MaxPlayers, sp.PlayerId, sp.ParticipationStatus
FROM dbo.SessionParticipants sp
JOIN dbo.Sessions s ON s.SessionId = sp.SessionId
JOIN dbo.Games g ON g.GameId = s.GameId
WHERE sp.SessionId = 17;
GO

-- ЛР2, завдання 2: тригер trg_SessionParticipants_KeepLastEditor
UPDATE dbo.SessionParticipants SET ParticipationStatus = 'Participant' WHERE SessionId = 17 AND PlayerId = 3;
GO

DELETE FROM dbo.SessionParticipants WHERE SessionId = 17 AND PlayerId = 3;
GO

-- Тригер trg_SessionParticipants_MaxPlayers
INSERT INTO dbo.SessionParticipants (SessionId, PlayerId) VALUES (17, 5), (17, 6);
GO
