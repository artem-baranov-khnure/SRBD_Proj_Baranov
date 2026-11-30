using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SRBD_Proj_Baranov.Models;
using SRBD_Proj_Baranov.Repositories;

namespace SRBD_Proj_Baranov.Controllers;

[ApiController]
[Route("api/users")]
[Authorize(Roles = "Admin")]
public class UsersController(UsersRepository users) : ControllerBase
{
    [HttpGet]
    public async Task<IEnumerable<UserDto>> GetAll() => (await users.GetAllAsync()).Select(UserDto.From);

    [HttpPut("{id:int}/role")]
    public async Task<ActionResult<UserDto>> SetRole(int id, RoleRequest request)
    {
        var user = await users.SetRoleAsync(id, request.Role);
        return user is null ? NotFound() : UserDto.From(user);
    }
}
