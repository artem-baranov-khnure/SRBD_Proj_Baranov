namespace SRBD_Proj_Baranov.Models;

public class EveryNthScore
{
    public int Position { get; set; }
    public int PlayerId { get; set; }
    public string Username { get; set; } = "";
    public int? Score { get; set; }
    public bool IsWinner { get; set; }
}
