namespace SRBD_Proj_Baranov.Models;

public class GameWithStats : Game
{
    public int SessionCount { get; set; }
    public DateTime? LastPlayedAt { get; set; }
}
