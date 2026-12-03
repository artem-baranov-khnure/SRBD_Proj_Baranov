using System.ComponentModel.DataAnnotations;

namespace SRBD_Proj_Baranov.Models;

public record InviteRequest([Range(1, int.MaxValue, ErrorMessage = "Оберіть гравця.")] int PlayerId);
