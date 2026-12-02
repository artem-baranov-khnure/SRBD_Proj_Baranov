namespace SRBD_Proj_Baranov.Models;

public class AppUser
{
    public int UserId { get; set; }
    public string Username { get; set; } = "";
    public string PasswordHash { get; set; } = "";
    public string UserRole { get; set; } = "";
    public int PlayerId { get; set; }
    public DateTime CreatedAt { get; set; }
}
