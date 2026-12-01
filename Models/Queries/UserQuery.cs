namespace SRBD_Proj_Baranov.Models;

public class UserQuery : PageQuery
{
    public string? Search { get; set; }
    public string? Role { get; set; }
}
