USE BoardGameTracker;
SET NOCOUNT ON;
SET XACT_ABORT ON;
GO

-- ЛР1, завдання 2: гра з найбільшою кількістю перемог кожного гравця
SELECT
    u.Username,
    dbo.fn_GetPlayerMostWonGameId(u.PlayerId) AS MostWonGameId,
    g.Name AS MostWonGame
FROM dbo.AppUsers u
LEFT JOIN dbo.Games g ON g.GameId = dbo.fn_GetPlayerMostWonGameId(u.PlayerId)
ORDER BY u.Username;
GO

-- ЛР1, завдання 11: завершення сесії та визначення переможців (двоє гравців з однаковим найбільшим рахунком)
DECLARE @SessionId INT = (
    SELECT TOP (1) s.SessionId
    FROM dbo.Sessions s
    JOIN dbo.Games g ON g.GameId = s.GameId
    WHERE s.SessionStatus = 'InProgress'
      AND (SELECT COUNT(*) FROM dbo.SessionParticipants sp
           WHERE sp.SessionId = s.SessionId AND sp.ParticipationStatus <> 'Declined') >= g.MinPlayers
    ORDER BY s.SessionId
);

BEGIN TRANSACTION;

UPDATE dbo.SessionParticipants
SET ParticipationStatus = 'Participant'
WHERE SessionId = @SessionId
  AND ParticipationStatus = 'Invited';

WITH Ranked AS (
    SELECT Score, ROW_NUMBER() OVER (ORDER BY PlayerId) AS Number
    FROM dbo.SessionParticipants
    WHERE SessionId = @SessionId
      AND ParticipationStatus IN ('Participant', 'Editor')
)
UPDATE Ranked
SET Score = CASE WHEN Number <= 2 THEN 100 ELSE 100 - Number * 10 END;

EXEC dbo.usp_FinishSession @SessionId = @SessionId;

SELECT s.SessionId, s.SessionStatus, sp.PlayerId, u.Username, sp.Score, sp.IsWinner
FROM dbo.Sessions s
JOIN dbo.SessionParticipants sp ON sp.SessionId = s.SessionId
JOIN dbo.AppUsers u ON u.PlayerId = sp.PlayerId
WHERE s.SessionId = @SessionId
ORDER BY sp.Score DESC;

IF XACT_STATE() <> 0
    ROLLBACK TRANSACTION;
GO

-- ПР3: кожен 2-й гравець завершеної сесії за місцем (поруч - усі гравці сесії для порівняння)
DECLARE @SessionId INT = (
    SELECT TOP (1) SessionId
    FROM dbo.vw_SessionSummary
    WHERE SessionStatus = 'Finished'
    ORDER BY ParticipantCount DESC, SessionId
);

SELECT u.Username, sp.Score, sp.IsWinner
FROM dbo.SessionParticipants sp
JOIN dbo.AppUsers u ON u.PlayerId = sp.PlayerId
WHERE sp.SessionId = @SessionId
  AND sp.ParticipationStatus IN ('Participant', 'Editor')
ORDER BY sp.Score DESC, sp.PlayerId;

SELECT * FROM dbo.fn_GetEveryNthPlayerScore(@SessionId, 2);
GO

-- ЛР2, завдання 2 (тригер trg_SessionParticipants_KeepLastEditor): зняття прав з останнього редактора
DECLARE @SessionId INT = (
    SELECT TOP (1) SessionId
    FROM dbo.SessionParticipants
    GROUP BY SessionId
    HAVING SUM(CASE WHEN ParticipationStatus = 'Editor' THEN 1 ELSE 0 END) = 1
    ORDER BY SessionId
);

BEGIN TRANSACTION;

BEGIN TRY
    UPDATE dbo.SessionParticipants
    SET ParticipationStatus = 'Participant'
    WHERE SessionId = @SessionId
      AND ParticipationStatus = 'Editor';
END TRY
BEGIN CATCH
    SELECT @SessionId AS SessionId, ERROR_NUMBER() AS ErrorNumber, ERROR_MESSAGE() AS ErrorMessage;
END CATCH;

IF XACT_STATE() <> 0
    ROLLBACK TRANSACTION;
GO

-- ЛР2, завдання 2 (тригер trg_SessionParticipants_KeepLastEditor): видалення всіх учасників сесії однією інструкцією
DECLARE @SessionId INT = (SELECT MIN(SessionId) FROM dbo.Sessions);

BEGIN TRANSACTION;

BEGIN TRY
    DELETE FROM dbo.SessionParticipants
    WHERE SessionId = @SessionId;
END TRY
BEGIN CATCH
    SELECT @SessionId AS SessionId, ERROR_NUMBER() AS ErrorNumber, ERROR_MESSAGE() AS ErrorMessage;
END CATCH;

IF XACT_STATE() <> 0
    ROLLBACK TRANSACTION;
GO

-- Тригер trg_SessionParticipants_MaxPlayers: запрошення на одного гравця більше, ніж вільних місць
DECLARE @SessionId INT, @FreeSeats INT;

SELECT TOP (1) @SessionId = s.SessionId, @FreeSeats = g.MaxPlayers - t.Seats
FROM dbo.Sessions s
JOIN dbo.Games g ON g.GameId = s.GameId
CROSS APPLY (
    SELECT COUNT(*) AS Seats
    FROM dbo.SessionParticipants sp
    WHERE sp.SessionId = s.SessionId
      AND sp.ParticipationStatus <> 'Declined'
) t
WHERE s.SessionStatus = 'InProgress'
  AND (SELECT COUNT(*) FROM dbo.Players) - t.Seats > g.MaxPlayers - t.Seats
ORDER BY g.MaxPlayers - t.Seats, s.SessionId;

BEGIN TRANSACTION;

BEGIN TRY
    INSERT INTO dbo.SessionParticipants (SessionId, PlayerId)
    SELECT TOP (@FreeSeats + 1) @SessionId, p.PlayerId
    FROM dbo.Players p
    WHERE NOT EXISTS (
        SELECT 1 FROM dbo.SessionParticipants sp
        WHERE sp.SessionId = @SessionId AND sp.PlayerId = p.PlayerId
    )
    ORDER BY p.PlayerId;
END TRY
BEGIN CATCH
    SELECT @SessionId AS SessionId, @FreeSeats AS FreeSeats, ERROR_NUMBER() AS ErrorNumber, ERROR_MESSAGE() AS ErrorMessage;
END CATCH;

IF XACT_STATE() <> 0
    ROLLBACK TRANSACTION;
GO

-- Тригер trg_Sessions_Audit: одна інструкція UPDATE змінює кілька сесій
BEGIN TRANSACTION;

UPDATE dbo.Sessions
SET Notes = N'Демонстрація аудиту'
WHERE SessionStatus = 'InProgress';

SELECT TOP (10) * FROM dbo.SessionAudit ORDER BY AuditId DESC;

IF XACT_STATE() <> 0
    ROLLBACK TRANSACTION;
GO

-- Тригер trg_Sessions_RecalculateStats: статистика гравців до і після повторного відкриття сесії
DECLARE @SessionId INT = (SELECT MIN(SessionId) FROM dbo.Sessions WHERE SessionStatus = 'Finished');

BEGIN TRANSACTION;

SELECT N'До' AS Moment, p.PlayerId, p.GamesPlayed, p.Wins, p.WinRate
FROM dbo.Players p
WHERE p.PlayerId IN (SELECT PlayerId FROM dbo.SessionParticipants WHERE SessionId = @SessionId);

UPDATE dbo.Sessions
SET SessionStatus = 'InProgress',
    FinishedAt = NULL
WHERE SessionId = @SessionId;

SELECT N'Після' AS Moment, p.PlayerId, p.GamesPlayed, p.Wins, p.WinRate
FROM dbo.Players p
WHERE p.PlayerId IN (SELECT PlayerId FROM dbo.SessionParticipants WHERE SessionId = @SessionId);

IF XACT_STATE() <> 0
    ROLLBACK TRANSACTION;
GO

-- Перелік тригерів бази даних
SELECT
    OBJECT_NAME(t.parent_id) AS TableName,
    t.name AS TriggerName,
    te.type_desc AS TriggerEvent,
    t.is_instead_of_trigger AS IsInsteadOf
FROM sys.triggers t
JOIN sys.trigger_events te ON te.object_id = t.object_id
ORDER BY TableName, TriggerName, TriggerEvent;
GO
