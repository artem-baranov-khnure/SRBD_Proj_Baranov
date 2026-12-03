using System.ComponentModel.DataAnnotations;

namespace SRBD_Proj_Baranov.Models;

public record LoginRequest([Required(ErrorMessage = "Введіть ім’я.")] string Username, [Required(ErrorMessage = "Введіть пароль.")] string Password);
