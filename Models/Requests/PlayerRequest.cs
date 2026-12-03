using System.ComponentModel.DataAnnotations;

namespace SRBD_Proj_Baranov.Models;

public record PlayerRequest([Required(ErrorMessage = "Введіть ім’я."), StringLength(50, MinimumLength = 3, ErrorMessage = "Ім’я: від 3 до 50 символів.")] string Username);
