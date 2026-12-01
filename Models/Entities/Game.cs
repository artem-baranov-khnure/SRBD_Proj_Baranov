namespace SRBD_Proj_Baranov.Models;

public class Game
{
    public int GameId { get; set; }
    public string Name { get; set; } = "";
    public int MinPlayers { get; set; }
    public int MaxPlayers { get; set; }
    public string? Description { get; set; }
}
