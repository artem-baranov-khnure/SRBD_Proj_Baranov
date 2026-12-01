namespace SRBD_Proj_Baranov.Models;

public class Player
{
    public int PlayerId { get; set; }
    public string Username { get; set; } = "";
    public DateTime CreatedAt { get; set; }
    public int TotalGames { get; set; }
    public int TotalWins { get; set; }
    public decimal WinRate { get; set; }
}
