using System.ComponentModel.DataAnnotations;

namespace SRBD_Proj_Baranov.Models;

public record CreateSessionRequest(
    [Range(1, int.MaxValue)] int GameId,
    List<int>? InvitePlayerIds,
    DateTime? PlayedAt,
    [StringLength(500)] string? Notes);
