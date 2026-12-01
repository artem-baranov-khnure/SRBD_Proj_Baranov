namespace SRBD_Proj_Baranov.Models;

public class HistoryQuery : PageQuery
{
    public int? GameId { get; set; }
    /// <summary>all (default), won, lost, open, planned.</summary>
    public string? Result { get; set; }
}
