namespace SRBD_Proj_Baranov.Models;

public class PlayerHistoryItem
{
    public int SessionId { get; set; }
    public int GameId { get; set; }
    public string GameName { get; set; } = "";
    public DateTime PlayedAt { get; set; }
    public string SessionStatus { get; set; } = "";
    public ParticipationStatus ParticipationStatus { get; set; }
    public int? Score { get; set; }
    public bool IsWinner { get; set; }
    public int ParticipantCount { get; set; }
}
