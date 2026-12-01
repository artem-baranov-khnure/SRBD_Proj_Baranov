namespace SRBD_Proj_Baranov.Models;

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
