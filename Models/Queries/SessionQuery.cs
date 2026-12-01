namespace SRBD_Proj_Baranov.Models;

public class SessionQuery : PageQuery
{
    public int? GameId { get; set; }
    /// <summary>Planned, InProgress, Finished or Open (= not finished).</summary>
    public string? Status { get; set; }
    public int? PlayerId { get; set; }
    public bool Mine { get; set; }
    public string? Search { get; set; }
    /// <summary>newest (default), oldest, upcoming, status, game, players.</summary>
    public string? Sort { get; set; }
}
