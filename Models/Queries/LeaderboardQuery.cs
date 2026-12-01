namespace SRBD_Proj_Baranov.Models;

public class LeaderboardQuery : PageQuery
{
    public string? Search { get; set; }
    /// <summary>winRate (default), wins, games.</summary>
    public string? Sort { get; set; }
    public int MinGames { get; set; }
}
