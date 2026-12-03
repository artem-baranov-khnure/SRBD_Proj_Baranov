using System.ComponentModel.DataAnnotations;

namespace SRBD_Proj_Baranov.Models;

public record RegisterRequest(
    [Required(ErrorMessage = "Введіть ім’я."), StringLength(50, MinimumLength = 3, ErrorMessage = "Ім’я: від 3 до 50 символів.")] string Username,
    [Required(ErrorMessage = "Введіть пароль."), StringLength(100, MinimumLength = 6, ErrorMessage = "Пароль: від 6 до 100 символів.")] string Password);
