using System.ComponentModel.DataAnnotations;

namespace SRBD_Proj_Baranov.Models;

public record LoginRequest([Required] string Username, [Required] string Password);
