using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SRBD_Proj_Baranov.Auth;
using SRBD_Proj_Baranov.Models;
using SRBD_Proj_Baranov.Repositories;

namespace SRBD_Proj_Baranov.Controllers;

[ApiController]
[Route("api/auth")]
public class AuthController(UsersRepository users, JwtTokenService tokens) : ControllerBase
{
    [AllowAnonymous]
    [HttpPost("register")]
    public async Task<ActionResult<AuthResponse>> Register(RegisterRequest request)
    {
        var user = await users.RegisterAsync(request.Username.Trim(), BCrypt.Net.BCrypt.HashPassword(request.Password), "User");
        return Ok(tokens.CreateToken(user));
    }

    [AllowAnonymous]
    [HttpPost("login")]
    public async Task<ActionResult<AuthResponse>> Login(LoginRequest request)
    {
        var user = await users.GetByUsernameAsync(request.Username);
        if (user is null || !BCrypt.Net.BCrypt.Verify(request.Password, user.PasswordHash))
            return Problem(statusCode: StatusCodes.Status401Unauthorized, title: "Invalid username or password.");

        return Ok(tokens.CreateToken(user));
    }

    [HttpGet("me")]
    public async Task<ActionResult<UserDto>> Me() =>
        await users.GetByIdAsync(User.GetUserId()) is { } user ? UserDto.From(user) : NotFound();
}
