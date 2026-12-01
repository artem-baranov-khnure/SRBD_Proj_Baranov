using System.ComponentModel.DataAnnotations;

namespace SRBD_Proj_Baranov.Models;

public record GameRequest(
    [Required, StringLength(100, MinimumLength = 1)] string Name,
    [Range(1, 255)] int MinPlayers,
    [Range(1, 255)] int MaxPlayers,
    [StringLength(500)] string? Description);
