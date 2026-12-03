using System.ComponentModel.DataAnnotations;

namespace SRBD_Proj_Baranov.Models;

public record GameRequest(
    [Required(ErrorMessage = "Введіть назву."), StringLength(100, MinimumLength = 1, ErrorMessage = "Назва: до 100 символів.")] string Name,
    [Range(1, 255, ErrorMessage = "Мін. гравців: від 1 до 255.")] int MinPlayers,
    [Range(1, 255, ErrorMessage = "Макс. гравців: від 1 до 255.")] int MaxPlayers,
    [StringLength(500, ErrorMessage = "Опис: до 500 символів.")] string? Description);
