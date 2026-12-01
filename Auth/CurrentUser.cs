using System.Security.Claims;

namespace SRBD_Proj_Baranov.Auth;

public static class CurrentUser
{
    public const string PlayerIdClaim = "playerId";

    public static int GetUserId(this ClaimsPrincipal user) =>
        int.Parse(user.FindFirstValue(ClaimTypes.NameIdentifier)!);

    public static int GetPlayerId(this ClaimsPrincipal user) =>
        int.Parse(user.FindFirstValue(PlayerIdClaim)!);

    public static bool IsAdmin(this ClaimsPrincipal user) => user.IsInRole("Admin");

    // Admins act as trusted callers: the DB skips the editor check when the actor is NULL.
    public static int? GetSessionActor(this ClaimsPrincipal user) => user.IsAdmin() ? null : user.GetPlayerId();
}
