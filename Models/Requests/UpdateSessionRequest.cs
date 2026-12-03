using System.ComponentModel.DataAnnotations;

namespace SRBD_Proj_Baranov.Models;

public record UpdateSessionRequest(DateTime PlayedAt, [StringLength(500, ErrorMessage = "Нотатки: до 500 символів.")] string? Notes);
