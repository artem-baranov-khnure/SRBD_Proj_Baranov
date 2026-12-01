using System.ComponentModel.DataAnnotations;

namespace SRBD_Proj_Baranov.Models;

public record RoleRequest([Required, RegularExpression("^(Admin|User)$")] string Role);
