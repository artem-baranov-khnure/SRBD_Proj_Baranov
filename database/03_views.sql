USE BoardGameTracker;
GO

CREATE VIEW dbo.vw_SessionSummary
AS
SELECT
    s.SessionId,
    s.GameId,
    g.Name AS GameName,
    g.MinPlayers,
    g.MaxPlayers,
    s.CreatedByPlayerId,
    creator.Username AS CreatedByUsername,
    s.PlayedAt,
    CASE WHEN s.SessionStatus = 'InProgress' AND s.PlayedAt > SYSUTCDATETIME() THEN 'Planned' ELSE s.SessionStatus END AS SessionStatus,
    s.FinishedAt,
    s.Notes,
    p.ParticipantCount,
    p.InvitedCount,
    p.TopScore,
    p.PlayerNames,
    p.WinnerNames
FROM dbo.Sessions s
JOIN dbo.Games g ON g.GameId = s.GameId
LEFT JOIN dbo.AppUsers creator ON creator.PlayerId = s.CreatedByPlayerId
JOIN (
    SELECT
        sp.SessionId,
        COUNT(CASE WHEN sp.ParticipationStatus IN ('Participant', 'Editor') THEN 1 END) AS ParticipantCount,
        COUNT(CASE WHEN sp.ParticipationStatus = 'Invited' THEN 1 END) AS InvitedCount,
        MAX(CASE WHEN sp.ParticipationStatus IN ('Participant', 'Editor') THEN sp.Score END) AS TopScore,
        STRING_AGG(CASE WHEN sp.ParticipationStatus IN ('Participant', 'Editor') THEN u.Username END, N', ')
            WITHIN GROUP (ORDER BY u.Username) AS PlayerNames,
        STRING_AGG(CASE WHEN sp.IsWinner = 1 THEN u.Username END, N', ')
            WITHIN GROUP (ORDER BY u.Username) AS WinnerNames
    FROM dbo.SessionParticipants sp
    JOIN dbo.AppUsers u ON u.PlayerId = sp.PlayerId
    GROUP BY sp.SessionId
) p ON p.SessionId = s.SessionId;
GO

CREATE VIEW dbo.vw_PlayerGameResults
AS
SELECT
    sp.PlayerId,
    s.GameId,
    COUNT(*) AS GamesPlayed,
    SUM(CAST(sp.IsWinner AS INT)) AS Wins,
    CAST(100.0 * SUM(CAST(sp.IsWinner AS INT)) / COUNT(*) AS DECIMAL(5,2)) AS WinRate
FROM dbo.SessionParticipants sp
JOIN dbo.Sessions s ON s.SessionId = sp.SessionId
WHERE s.SessionStatus = 'Finished'
  AND sp.ParticipationStatus IN ('Participant', 'Editor')
GROUP BY sp.PlayerId, s.GameId;
GO

CREATE VIEW dbo.vw_PlayerOverallStats
AS
SELECT
    p.PlayerId,
    u.Username,
    u.CreatedAt,
    p.GamesPlayed,
    p.Wins,
    p.GamesPlayed - p.Wins AS Losses,
    p.WinRate,
    (SELECT COUNT(*) FROM dbo.PlayerGameStats pgs WHERE pgs.PlayerId = p.PlayerId) AS DistinctGamesPlayed
FROM dbo.Players p
JOIN dbo.AppUsers u ON u.PlayerId = p.PlayerId;
GO
