USE BoardGameTracker;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET NOCOUNT ON;
GO

IF EXISTS (SELECT 1 FROM dbo.Players)
BEGIN
    PRINT 'Seed skipped: data already present.';
    RETURN;
END;

INSERT INTO dbo.Games (Name, MinPlayers, MaxPlayers, Description) VALUES
    (N'Catan',            3, 4, N'Trade, build and settle the island.'),
    (N'Carcassonne',      2, 5, N'Tile-laying game of medieval landscapes.'),
    (N'Ticket to Ride',   2, 5, N'Build train routes across the map.'),
    (N'Azul',             2, 4, N'Draft colorful tiles to decorate a palace wall.'),
    (N'7 Wonders',        3, 7, N'Draft cards to develop an ancient civilization.');

INSERT INTO dbo.Players (Nickname) VALUES
    (N'Artem'), (N'Olena'), (N'Max'), (N'Iryna'), (N'Dmytro'), (N'Sofia'), (N'Taras');

DECLARE @Catan INT = (SELECT GameId FROM dbo.Games WHERE Name = N'Catan'),
        @Carc  INT = (SELECT GameId FROM dbo.Games WHERE Name = N'Carcassonne'),
        @TtR   INT = (SELECT GameId FROM dbo.Games WHERE Name = N'Ticket to Ride'),
        @Azul  INT = (SELECT GameId FROM dbo.Games WHERE Name = N'Azul'),
        @Wond  INT = (SELECT GameId FROM dbo.Games WHERE Name = N'7 Wonders');

DECLARE @Seed TABLE
(
    Id       INT IDENTITY(1,1),
    GameId   INT,
    PlayedAt DATETIME2(0),
    Scores   NVARCHAR(200),
    Finish   BIT
);

-- Scores: "PlayerId:Score,..."
INSERT INTO @Seed (GameId, PlayedAt, Scores, Finish) VALUES
    (@Catan, '2026-09-01 18:00', N'1:10,2:8,3:7',            1),
    (@Catan, '2026-09-08 18:00', N'1:9,2:10,4:6,5:5',        1),
    (@Carc,  '2026-09-12 17:00', N'1:120,3:98',              1),
    (@TtR,   '2026-09-15 19:00', N'2:105,3:111,6:87',        1),
    (@Azul,  '2026-09-20 16:00', N'1:64,4:72,5:58,6:64',     1),
    (@Wond,  '2026-09-27 20:00', N'1:55,2:48,3:61,4:50,5:44,6:59,7:52', 1),
    (@Catan, '2026-10-04 18:00', N'1:10,3:9,7:6',            1),
    (@Carc,  '2026-10-10 17:00', N'1:134,2:134,4:110',       1),
    (@Azul,  '2026-10-18 16:00', N'3:80,5:67',               1),
    (@TtR,   '2026-11-02 19:00', N'1:NULL,2:NULL,7:NULL',    0);

DECLARE @Id INT = 1, @Max INT = (SELECT MAX(Id) FROM @Seed),
        @GameId INT, @PlayedAt DATETIME2(0), @Scores NVARCHAR(200), @Finish BIT,
        @PlayerIds NVARCHAR(200), @SessionId INT;

WHILE @Id <= @Max
BEGIN
    SELECT @GameId = GameId, @PlayedAt = PlayedAt, @Scores = Scores, @Finish = Finish FROM @Seed WHERE Id = @Id;

    SELECT @PlayerIds = STRING_AGG(LEFT(value, CHARINDEX(':', value) - 1), ',')
    FROM STRING_SPLIT(@Scores, ',');

    DECLARE @Out TABLE (SessionId INT);
    DELETE FROM @Out;
    INSERT INTO @Out EXEC dbo.usp_CreateGameSession @GameId = @GameId, @PlayerIds = @PlayerIds, @PlayedAt = @PlayedAt, @SessionId = @SessionId OUTPUT;

    UPDATE sp
    SET Score = TRY_CAST(SUBSTRING(s.value, CHARINDEX(':', s.value) + 1, 10) AS INT)
    FROM dbo.SessionParticipants sp
    JOIN STRING_SPLIT(@Scores, ',') s ON sp.PlayerId = CAST(LEFT(s.value, CHARINDEX(':', s.value) - 1) AS INT)
    WHERE sp.SessionId = @SessionId;

    IF @Finish = 1
    BEGIN
        EXEC dbo.usp_FinishSession @SessionId = @SessionId;
        UPDATE dbo.GameSessions SET FinishedAt = DATEADD(HOUR, 2, @PlayedAt) WHERE SessionId = @SessionId;
    END;

    SET @Id += 1;
END;

PRINT 'Seed completed.';
GO
