using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SRBD_Proj_Baranov.Auth;
using SRBD_Proj_Baranov.Models;
using SRBD_Proj_Baranov.Repositories;

namespace SRBD_Proj_Baranov.Controllers;

[ApiController]
[Route("api/users")]
[Authorize(Roles = "Admin")]
public class UsersController(UsersRepository users) : ControllerBase
{
    [HttpGet]
    public async Task<PagedResult<UserDto>> GetAll([FromQuery] UserQuery query)
    {
        var page = await users.GetPageAsync(query);
        return new PagedResult<UserDto>(page.Items.Select(UserDto.From).ToList(), page.TotalCount, page.Page, page.PageSize);
    }

    [HttpPost]
    public async Task<ActionResult<UserDto>> Create(CreateUserRequest request)
    {
        var user = await users.RegisterAsync(request.Username.Trim(), BCrypt.Net.BCrypt.HashPassword(request.Password), request.Role);
        return UserDto.From(user);
    }

    [HttpPut("{id:int}/role")]
    public async Task<ActionResult<UserDto>> SetRole(int id, RoleRequest request)
    {
        if (User.GetUserId() == id)
            return Problem(statusCode: StatusCodes.Status400BadRequest, title: "Не можна змінити власну роль.");
        return await users.SetRoleAsync(id, request.Role) is { } user ? UserDto.From(user) : NotFound();
    }
}
