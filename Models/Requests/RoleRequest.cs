using System.ComponentModel.DataAnnotations;

namespace SRBD_Proj_Baranov.Models;

public record RoleRequest([Required(ErrorMessage = "Оберіть роль."), RegularExpression("^(Admin|User)$", ErrorMessage = "Неправильна роль.")] string Role);
