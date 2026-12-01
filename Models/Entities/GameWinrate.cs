namespace SRBD_Proj_Baranov.Models;

public class GameWinrate
{
    public int PlayerId { get; set; }
    public string Nickname { get; set; } = "";
    public int GameId { get; set; }
    public int GamesPlayed { get; set; }
    public int Wins { get; set; }
    public decimal WinRate { get; set; }
}
