namespace SRBD_Proj_Baranov.Models;

public class PlayerOverallStats
{
    public int PlayerId { get; set; }
    public string Username { get; set; } = "";
    public DateTime CreatedAt { get; set; }
    public int TotalGames { get; set; }
    public int TotalWins { get; set; }
    public int TotalLosses { get; set; }
    public decimal WinRate { get; set; }
    public int DistinctGamesPlayed { get; set; }
    public long Place { get; set; }
}
