namespace SRBD_Proj_Baranov.Models;

public record UserDto(int UserId, string Username, string Role, int PlayerId, string Nickname, DateTime CreatedAt)
{
    public static UserDto From(AppUser u) => new(u.UserId, u.Username, u.Role, u.PlayerId, u.Nickname, u.CreatedAt);
}
