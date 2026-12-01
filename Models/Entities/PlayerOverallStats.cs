namespace SRBD_Proj_Baranov.Models;

public class PlayerOverallStats
{
    public int PlayerId { get; set; }
    public string Username { get; set; } = "";
    public DateTime CreatedAt { get; set; }
    public int GamesPlayed { get; set; }
    public int Wins { get; set; }
    public int Losses { get; set; }
    public decimal WinRate { get; set; }
    public int DistinctGamesPlayed { get; set; }
    public long Place { get; set; }
}
