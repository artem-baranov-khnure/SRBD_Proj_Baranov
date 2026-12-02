namespace SRBD_Proj_Baranov.Models;

public class Participant
{
    public int PlayerId { get; set; }
    public string Username { get; set; } = "";
    public ParticipationStatus ParticipationStatus { get; set; }
    public int? InvitedByPlayerId { get; set; }
    public string? InvitedByUsername { get; set; }
    public int? Score { get; set; }
    public bool IsWinner { get; set; }
    public long? Place { get; set; }
}
