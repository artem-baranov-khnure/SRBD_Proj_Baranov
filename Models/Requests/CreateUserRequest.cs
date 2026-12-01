using System.ComponentModel.DataAnnotations;

namespace SRBD_Proj_Baranov.Models;

public record CreateUserRequest(
    [Required, StringLength(50, MinimumLength = 3)] string Username,
    [Required, StringLength(100, MinimumLength = 6)] string Password,
    [Required, RegularExpression("^(Admin|User)$")] string Role);
