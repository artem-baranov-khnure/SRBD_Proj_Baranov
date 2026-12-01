namespace SRBD_Proj_Baranov.Models;

public enum ParticipationStatus
{
    Invited,
    Declined,
    Participant,
    Editor
}

public static class ParticipationStatusExtensions
{
    public static bool IsActive(this ParticipationStatus status) =>
        status is ParticipationStatus.Participant or ParticipationStatus.Editor;
}

public class Player
{
    public int PlayerId { get; set; }
    public string Nickname { get; set; } = "";
    public DateTime CreatedAt { get; set; }
    public int TotalGames { get; set; }
    public int TotalWins { get; set; }
    public decimal WinRate { get; set; }
}

public class Game
{
    public int GameId { get; set; }
    public string Name { get; set; } = "";
    public int MinPlayers { get; set; }
    public int MaxPlayers { get; set; }
    public string? Description { get; set; }
}

public class GameWithStats : Game
{
    public int SessionCount { get; set; }
    public DateTime? LastPlayedAt { get; set; }
}

public class SessionSummary
{
    public int SessionId { get; set; }
    public int GameId { get; set; }
    public string GameName { get; set; } = "";
    public int MinPlayers { get; set; }
    public int MaxPlayers { get; set; }
    public int? CreatedByPlayerId { get; set; }
    public string? CreatedByNickname { get; set; }
    public DateTime PlayedAt { get; set; }
    public string Status { get; set; } = "";
    public DateTime? FinishedAt { get; set; }
    public string? Notes { get; set; }
    public int ParticipantCount { get; set; }
    public int InvitedCount { get; set; }
    public int? TopScore { get; set; }
    public string? PlayerNames { get; set; }
    public string? Winners { get; set; }
}

public class Participant
{
    public int PlayerId { get; set; }
    public string Nickname { get; set; } = "";
    public ParticipationStatus Status { get; set; }
    public int? InvitedByPlayerId { get; set; }
    public string? InvitedByNickname { get; set; }
    public int? Score { get; set; }
    public bool IsWinner { get; set; }
    public DateTime UpdatedAt { get; set; }
}

public class SessionDetails : SessionSummary
{
    public List<Participant> Participants { get; set; } = [];
    public ParticipationStatus? MyStatus { get; set; }
    public bool CanEdit { get; set; }
}

public class Invitation
{
    public int SessionId { get; set; }
    public int GameId { get; set; }
    public string GameName { get; set; } = "";
    public DateTime PlayedAt { get; set; }
    public int? InvitedByPlayerId { get; set; }
    public string? InvitedByNickname { get; set; }
    public DateTime InvitedAt { get; set; }
    public int ParticipantCount { get; set; }
    public int MaxPlayers { get; set; }
}

public class PlayerHistoryItem
{
    public int SessionId { get; set; }
    public int GameId { get; set; }
    public string GameName { get; set; } = "";
    public DateTime PlayedAt { get; set; }
    public string Status { get; set; } = "";
    public ParticipationStatus ParticipationStatus { get; set; }
    public int? Score { get; set; }
    public bool IsWinner { get; set; }
    public int ParticipantCount { get; set; }
}

public class LeaderboardEntry
{
    public long Rank { get; set; }
    public int PlayerId { get; set; }
    public string Nickname { get; set; } = "";
    public int GamesPlayed { get; set; }
    public int Wins { get; set; }
    public decimal WinRate { get; set; }
    public DateTime LastRecalculatedAt { get; set; }
}

public class GameWinrate
{
    public int PlayerId { get; set; }
    public string Nickname { get; set; } = "";
    public int GameId { get; set; }
    public int GamesPlayed { get; set; }
    public int Wins { get; set; }
    public decimal WinRate { get; set; }
}

public class EveryNthScore
{
    public int Position { get; set; }
    public int PlayerId { get; set; }
    public string Nickname { get; set; } = "";
    public int? Score { get; set; }
    public bool IsWinner { get; set; }
}

public class SessionWinrate
{
    public int PlayerId { get; set; }
    public string Nickname { get; set; } = "";
    public int GameId { get; set; }
    public int GamesPlayed { get; set; }
    public int Wins { get; set; }
    public decimal WinRate { get; set; }
    public decimal OverallWinRate { get; set; }
}

public class PlayerOverallStats
{
    public int PlayerId { get; set; }
    public string Nickname { get; set; } = "";
    public DateTime CreatedAt { get; set; }
    public int TotalGames { get; set; }
    public int TotalWins { get; set; }
    public int TotalLosses { get; set; }
    public decimal WinRate { get; set; }
    public int DistinctGamesPlayed { get; set; }
}

public class AppUser
{
    public int UserId { get; set; }
    public string Username { get; set; } = "";
    public string PasswordHash { get; set; } = "";
    public string Role { get; set; } = "";
    public int PlayerId { get; set; }
    public string Nickname { get; set; } = "";
    public DateTime CreatedAt { get; set; }
}

public record UserDto(int UserId, string Username, string Role, int PlayerId, string Nickname, DateTime CreatedAt)
{
    public static UserDto From(AppUser u) => new(u.UserId, u.Username, u.Role, u.PlayerId, u.Nickname, u.CreatedAt);
}

public record AuthResponse(string Token, DateTime ExpiresAt, UserDto User);

public record WinRateResponse(int PlayerId, int? GameId, decimal WinRate);
