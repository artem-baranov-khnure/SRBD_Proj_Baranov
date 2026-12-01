USE BoardGameTracker;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

CREATE OR ALTER VIEW dbo.vw_SessionSummary
AS
SELECT
    gs.SessionId,
    gs.GameId,
    g.Name AS GameName,
    g.MinPlayers,
    g.MaxPlayers,
    gs.CreatedByPlayerId,
    cu.Username AS CreatedByUsername,
    gs.PlayedAt,
    CASE WHEN gs.Status = 'InProgress' AND gs.PlayedAt > SYSUTCDATETIME() THEN 'Planned' ELSE gs.Status END AS Status,
    gs.FinishedAt,
    gs.Notes,
    (SELECT COUNT(*) FROM dbo.SessionParticipants sp
      WHERE sp.SessionId = gs.SessionId AND sp.ParticipationStatus IN ('Participant', 'Editor')) AS ParticipantCount,
    (SELECT COUNT(*) FROM dbo.SessionParticipants sp
      WHERE sp.SessionId = gs.SessionId AND sp.ParticipationStatus = 'Invited') AS InvitedCount,
    (SELECT MAX(sp.Score) FROM dbo.SessionParticipants sp
      WHERE sp.SessionId = gs.SessionId AND sp.ParticipationStatus IN ('Participant', 'Editor')) AS TopScore,
    (SELECT STRING_AGG(u.Username, N', ') WITHIN GROUP (ORDER BY u.Username)
       FROM dbo.SessionParticipants sp
       JOIN dbo.AppUsers u ON u.PlayerId = sp.PlayerId
      WHERE sp.SessionId = gs.SessionId AND sp.ParticipationStatus IN ('Participant', 'Editor')) AS PlayerNames,
    (SELECT STRING_AGG(u.Username, N', ') WITHIN GROUP (ORDER BY u.Username)
       FROM dbo.SessionParticipants sp
       JOIN dbo.AppUsers u ON u.PlayerId = sp.PlayerId
      WHERE sp.SessionId = gs.SessionId AND sp.IsWinner = 1) AS WinnerNames
FROM dbo.Sessions gs
JOIN dbo.Games g ON g.GameId = gs.GameId
LEFT JOIN dbo.AppUsers cu ON cu.PlayerId = gs.CreatedByPlayerId;
GO

CREATE OR ALTER VIEW dbo.vw_PlayerOverallStats
AS
SELECT
    p.PlayerId,
    u.Username,
    u.CreatedAt,
    p.GamesPlayed,
    p.Wins,
    p.GamesPlayed - p.Wins AS Losses,
    p.WinRate,
    (SELECT COUNT(*) FROM dbo.PlayerGameStats s WHERE s.PlayerId = p.PlayerId) AS DistinctGamesPlayed
FROM dbo.Players p
JOIN dbo.AppUsers u ON u.PlayerId = p.PlayerId;
GO
