USE BoardGameTracker;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

IF OBJECT_ID(N'dbo.Players', N'U') IS NULL
CREATE TABLE dbo.Players
(
    PlayerId    INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_Players PRIMARY KEY,
    Nickname    NVARCHAR(50)      NOT NULL CONSTRAINT UQ_Players_Nickname UNIQUE,
    CreatedAt   DATETIME2(0)      NOT NULL CONSTRAINT DF_Players_CreatedAt DEFAULT SYSUTCDATETIME(),
    TotalGames  INT               NOT NULL CONSTRAINT DF_Players_TotalGames DEFAULT 0,
    TotalWins   INT               NOT NULL CONSTRAINT DF_Players_TotalWins DEFAULT 0,
    WinRate     DECIMAL(5,2)      NOT NULL CONSTRAINT DF_Players_WinRate DEFAULT 0,
    CONSTRAINT CK_Players_Nickname CHECK (LEN(Nickname) > 0),
    CONSTRAINT CK_Players_Totals CHECK (TotalGames >= 0 AND TotalWins BETWEEN 0 AND TotalGames),
    CONSTRAINT CK_Players_WinRate CHECK (WinRate BETWEEN 0 AND 100)
);
GO

IF OBJECT_ID(N'dbo.Games', N'U') IS NULL
CREATE TABLE dbo.Games
(
    GameId      INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_Games PRIMARY KEY,
    Name        NVARCHAR(100)     NOT NULL CONSTRAINT UQ_Games_Name UNIQUE,
    MinPlayers  TINYINT           NOT NULL,
    MaxPlayers  TINYINT           NOT NULL,
    Description NVARCHAR(500)     NULL,
    CONSTRAINT CK_Games_Name CHECK (LEN(Name) > 0),
    CONSTRAINT CK_Games_Players CHECK (MinPlayers >= 1 AND MaxPlayers >= MinPlayers)
);
GO

IF OBJECT_ID(N'dbo.GameSessions', N'U') IS NULL
CREATE TABLE dbo.GameSessions
(
    SessionId         INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_GameSessions PRIMARY KEY,
    GameId            INT               NOT NULL CONSTRAINT FK_GameSessions_Games REFERENCES dbo.Games(GameId),
    CreatedByPlayerId INT               NULL CONSTRAINT FK_GameSessions_CreatedBy REFERENCES dbo.Players(PlayerId),
    PlayedAt          DATETIME2(0)      NOT NULL CONSTRAINT DF_GameSessions_PlayedAt DEFAULT SYSUTCDATETIME(),
    Status            VARCHAR(20)       NOT NULL CONSTRAINT DF_GameSessions_Status DEFAULT 'InProgress',
    FinishedAt        DATETIME2(0)      NULL,
    Notes             NVARCHAR(500)     NULL,
    CONSTRAINT CK_GameSessions_Status CHECK (Status IN ('InProgress', 'Finished')),
    CONSTRAINT CK_GameSessions_FinishedAt CHECK ((Status = 'Finished' AND FinishedAt IS NOT NULL) OR (Status = 'InProgress' AND FinishedAt IS NULL))
);
GO

-- Status is the participation enum: Invited -> Participant | Declined; Editor = Participant with edit rights.
IF OBJECT_ID(N'dbo.SessionParticipants', N'U') IS NULL
CREATE TABLE dbo.SessionParticipants
(
    SessionId         INT          NOT NULL CONSTRAINT FK_SessionParticipants_Sessions REFERENCES dbo.GameSessions(SessionId) ON DELETE CASCADE,
    PlayerId          INT          NOT NULL CONSTRAINT FK_SessionParticipants_Players REFERENCES dbo.Players(PlayerId),
    Status            VARCHAR(20)  NOT NULL CONSTRAINT DF_SessionParticipants_Status DEFAULT 'Invited',
    InvitedByPlayerId INT          NULL CONSTRAINT FK_SessionParticipants_InvitedBy REFERENCES dbo.Players(PlayerId),
    Score             INT          NULL,
    IsWinner          BIT          NOT NULL CONSTRAINT DF_SessionParticipants_IsWinner DEFAULT 0,
    UpdatedAt         DATETIME2(0) NOT NULL CONSTRAINT DF_SessionParticipants_UpdatedAt DEFAULT SYSUTCDATETIME(),
    CONSTRAINT PK_SessionParticipants PRIMARY KEY (SessionId, PlayerId),
    CONSTRAINT CK_SessionParticipants_Status CHECK (Status IN ('Invited', 'Declined', 'Participant', 'Editor')),
    CONSTRAINT CK_SessionParticipants_ActiveOnly CHECK (Status IN ('Participant', 'Editor') OR (Score IS NULL AND IsWinner = 0))
);
GO

IF OBJECT_ID(N'dbo.PlayerGameStats', N'U') IS NULL
CREATE TABLE dbo.PlayerGameStats
(
    PlayerId            INT          NOT NULL CONSTRAINT FK_PlayerGameStats_Players REFERENCES dbo.Players(PlayerId) ON DELETE CASCADE,
    GameId              INT          NOT NULL CONSTRAINT FK_PlayerGameStats_Games REFERENCES dbo.Games(GameId) ON DELETE CASCADE,
    GamesPlayed         INT          NOT NULL,
    Wins                INT          NOT NULL,
    WinRate             DECIMAL(5,2) NOT NULL,
    LastRecalculatedAt  DATETIME2(0) NOT NULL CONSTRAINT DF_PlayerGameStats_LastRecalculatedAt DEFAULT SYSUTCDATETIME(),
    CONSTRAINT PK_PlayerGameStats PRIMARY KEY (PlayerId, GameId),
    CONSTRAINT CK_PlayerGameStats_Values CHECK (GamesPlayed >= 0 AND Wins BETWEEN 0 AND GamesPlayed AND WinRate BETWEEN 0 AND 100)
);
GO

IF OBJECT_ID(N'dbo.AppUsers', N'U') IS NULL
CREATE TABLE dbo.AppUsers
(
    UserId       INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_AppUsers PRIMARY KEY,
    Username     NVARCHAR(50)      NOT NULL CONSTRAINT UQ_AppUsers_Username UNIQUE,
    PasswordHash NVARCHAR(200)     NOT NULL,
    Role         VARCHAR(20)       NOT NULL CONSTRAINT DF_AppUsers_Role DEFAULT 'User',
    PlayerId     INT               NOT NULL CONSTRAINT UQ_AppUsers_PlayerId UNIQUE
                                   CONSTRAINT FK_AppUsers_Players REFERENCES dbo.Players(PlayerId) ON DELETE CASCADE,
    CreatedAt    DATETIME2(0)      NOT NULL CONSTRAINT DF_AppUsers_CreatedAt DEFAULT SYSUTCDATETIME(),
    CONSTRAINT CK_AppUsers_Role CHECK (Role IN ('Admin', 'User')),
    CONSTRAINT CK_AppUsers_Username CHECK (LEN(Username) >= 3)
);
GO
