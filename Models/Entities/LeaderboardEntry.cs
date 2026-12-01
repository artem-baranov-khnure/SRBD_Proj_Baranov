namespace SRBD_Proj_Baranov.Models;

public class LeaderboardEntry
{
    public long Place { get; set; }
    public int PlayerId { get; set; }
    public string Username { get; set; } = "";
    public int GamesPlayed { get; set; }
    public int Wins { get; set; }
    public decimal WinRate { get; set; }
}
