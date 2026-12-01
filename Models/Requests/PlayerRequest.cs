using System.ComponentModel.DataAnnotations;

namespace SRBD_Proj_Baranov.Models;

public record PlayerRequest([Required, StringLength(50, MinimumLength = 3)] string Username);
