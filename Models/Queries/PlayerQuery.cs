namespace SRBD_Proj_Baranov.Models;

public class PlayerQuery : PageQuery
{
    public string? Search { get; set; }
    /// <summary>name (default), winRate, wins, games.</summary>
    public string? Sort { get; set; }
    public int[] Exclude { get; set; } = [];
}
