USE BoardGameTracker;
GO

CREATE TABLE dbo.Players
(
    PlayerId    INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_Players PRIMARY KEY,
    GamesPlayed INT               NOT NULL CONSTRAINT DF_Players_GamesPlayed DEFAULT 0,
    Wins        INT               NOT NULL CONSTRAINT DF_Players_Wins DEFAULT 0,
    WinRate     DECIMAL(5,2)      NOT NULL CONSTRAINT DF_Players_WinRate DEFAULT 0,
    CONSTRAINT CK_Players_Values CHECK (GamesPlayed >= 0 AND Wins BETWEEN 0 AND GamesPlayed AND WinRate BETWEEN 0 AND 100)
);

CREATE TABLE dbo.AppUsers
(
    UserId       INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_AppUsers PRIMARY KEY,
    Username     NVARCHAR(50)      NOT NULL CONSTRAINT UQ_AppUsers_Username UNIQUE,
    PasswordHash NVARCHAR(200)     NOT NULL,
    UserRole     VARCHAR(20)       NOT NULL CONSTRAINT DF_AppUsers_UserRole DEFAULT 'User',
    PlayerId     INT               NOT NULL CONSTRAINT UQ_AppUsers_PlayerId UNIQUE
                                   CONSTRAINT FK_AppUsers_Players REFERENCES dbo.Players (PlayerId) ON DELETE CASCADE,
    CreatedAt    DATETIME2(0)      NOT NULL CONSTRAINT DF_AppUsers_CreatedAt DEFAULT SYSUTCDATETIME(),
    CONSTRAINT CK_AppUsers_UserRole CHECK (UserRole IN ('Admin', 'User')),
    CONSTRAINT CK_AppUsers_Username CHECK (LEN(Username) >= 3)
);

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

CREATE TABLE dbo.Sessions
(
    SessionId         INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_Sessions PRIMARY KEY,
    GameId            INT               NOT NULL CONSTRAINT FK_Sessions_Games REFERENCES dbo.Games (GameId),
    CreatedByPlayerId INT               NULL     CONSTRAINT FK_Sessions_CreatedBy REFERENCES dbo.Players (PlayerId),
    PlayedAt          DATETIME2(0)      NOT NULL CONSTRAINT DF_Sessions_PlayedAt DEFAULT SYSUTCDATETIME(),
    SessionStatus     VARCHAR(20)       NOT NULL CONSTRAINT DF_Sessions_SessionStatus DEFAULT 'InProgress',
    FinishedAt        DATETIME2(0)      NULL,
    Notes             NVARCHAR(500)     NULL,
    CONSTRAINT CK_Sessions_SessionStatus CHECK (SessionStatus IN ('InProgress', 'Finished')),
    CONSTRAINT CK_Sessions_FinishedAt CHECK ((SessionStatus = 'Finished' AND FinishedAt IS NOT NULL) OR (SessionStatus = 'InProgress' AND FinishedAt IS NULL))
);

CREATE TABLE dbo.SessionParticipants
(
    SessionId           INT         NOT NULL CONSTRAINT FK_SessionParticipants_Sessions REFERENCES dbo.Sessions (SessionId) ON DELETE CASCADE,
    PlayerId            INT         NOT NULL CONSTRAINT FK_SessionParticipants_Players REFERENCES dbo.Players (PlayerId),
    ParticipationStatus VARCHAR(20) NOT NULL CONSTRAINT DF_SessionParticipants_ParticipationStatus DEFAULT 'Invited',
    InvitedByPlayerId   INT         NULL     CONSTRAINT FK_SessionParticipants_InvitedBy REFERENCES dbo.Players (PlayerId),
    Score               INT         NULL,
    IsWinner            BIT         NOT NULL CONSTRAINT DF_SessionParticipants_IsWinner DEFAULT 0,
    CONSTRAINT PK_SessionParticipants PRIMARY KEY (SessionId, PlayerId),
    CONSTRAINT CK_SessionParticipants_ParticipationStatus CHECK (ParticipationStatus IN ('Invited', 'Declined', 'Participant', 'Editor')),
    CONSTRAINT CK_SessionParticipants_ActiveOnly CHECK (ParticipationStatus IN ('Participant', 'Editor') OR (Score IS NULL AND IsWinner = 0))
);

CREATE TABLE dbo.PlayerGameStats
(
    PlayerId    INT          NOT NULL CONSTRAINT FK_PlayerGameStats_Players REFERENCES dbo.Players (PlayerId) ON DELETE CASCADE,
    GameId      INT          NOT NULL CONSTRAINT FK_PlayerGameStats_Games REFERENCES dbo.Games (GameId) ON DELETE CASCADE,
    GamesPlayed INT          NOT NULL,
    Wins        INT          NOT NULL,
    WinRate     DECIMAL(5,2) NOT NULL,
    CONSTRAINT PK_PlayerGameStats PRIMARY KEY (PlayerId, GameId),
    CONSTRAINT CK_PlayerGameStats_Values CHECK (GamesPlayed > 0 AND Wins BETWEEN 0 AND GamesPlayed AND WinRate BETWEEN 0 AND 100)
);

CREATE TABLE dbo.SessionAudit
(
    AuditId          INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_SessionAudit PRIMARY KEY,
    SessionId        INT               NOT NULL,
    Operation        VARCHAR(10)       NOT NULL,
    OldSessionStatus VARCHAR(20)       NULL,
    NewSessionStatus VARCHAR(20)       NULL,
    OldPlayedAt      DATETIME2(0)      NULL,
    NewPlayedAt      DATETIME2(0)      NULL,
    ChangedAt        DATETIME2(0)      NOT NULL CONSTRAINT DF_SessionAudit_ChangedAt DEFAULT SYSUTCDATETIME(),
    ChangedBy        NVARCHAR(128)     NOT NULL CONSTRAINT DF_SessionAudit_ChangedBy DEFAULT SUSER_SNAME(),
    CONSTRAINT CK_SessionAudit_Operation CHECK (Operation IN ('Insert', 'Update', 'Delete'))
);
GO
