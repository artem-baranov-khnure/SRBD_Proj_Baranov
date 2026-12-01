namespace SRBD_Proj_Baranov.Models;

public class GameQuery : PageQuery
{
    public string? Search { get; set; }
    /// <summary>Games playable with this many players; 6 means 6 or more.</summary>
    public int? Players { get; set; }
    /// <summary>name (default), popular, recent.</summary>
    public string? Sort { get; set; }
}
