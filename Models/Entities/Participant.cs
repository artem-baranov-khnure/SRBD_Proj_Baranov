namespace SRBD_Proj_Baranov.Models;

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
