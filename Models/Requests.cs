using System.ComponentModel.DataAnnotations;

namespace SRBD_Proj_Baranov.Models;

public record PlayerRequest([Required, StringLength(50, MinimumLength = 1)] string Nickname);

public record GameRequest(
    [Required, StringLength(100, MinimumLength = 1)] string Name,
    [Range(1, 255)] int MinPlayers,
    [Range(1, 255)] int MaxPlayers,
    [StringLength(500)] string? Description);

public record CreateSessionRequest(
    [Range(1, int.MaxValue)] int GameId,
    List<int>? InvitePlayerIds,
    DateTime? PlayedAt,
    [StringLength(500)] string? Notes);

public record UpdateSessionRequest(DateTime PlayedAt, [StringLength(500)] string? Notes);

public record InviteRequest([Range(1, int.MaxValue)] int PlayerId);

public record RespondRequest(bool Accept);

public record ScoreRequest(int Score);

public record RoleChangeRequest(ParticipationStatus Status);

public record LoginRequest([Required] string Username, [Required] string Password);

public record RegisterRequest(
    [Required, StringLength(50, MinimumLength = 3)] string Username,
    [Required, StringLength(100, MinimumLength = 6)] string Password);

public record CreateUserRequest(
    [Required, StringLength(50, MinimumLength = 3)] string Username,
    [Required, StringLength(100, MinimumLength = 6)] string Password,
    [Required, RegularExpression("^(Admin|User)$")] string Role);

public record RoleRequest([Required, RegularExpression("^(Admin|User)$")] string Role);
