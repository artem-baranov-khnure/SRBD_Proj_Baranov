namespace SRBD_Proj_Baranov.Models;

public class SessionSummary
{
    public int SessionId { get; set; }
    public int GameId { get; set; }
    public string GameName { get; set; } = "";
    public int MinPlayers { get; set; }
    public int MaxPlayers { get; set; }
    public int? CreatedByPlayerId { get; set; }
    public string? CreatedByUsername { get; set; }
    public DateTime PlayedAt { get; set; }
    public string SessionStatus { get; set; } = "";
    public DateTime? FinishedAt { get; set; }
    public string? Notes { get; set; }
    public int ParticipantCount { get; set; }
    public int InvitedCount { get; set; }
    public int? TopScore { get; set; }
    public string? PlayerNames { get; set; }
    public string? WinnerNames { get; set; }
}
