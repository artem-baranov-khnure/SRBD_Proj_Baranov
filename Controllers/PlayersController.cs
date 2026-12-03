using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SRBD_Proj_Baranov.Auth;
using SRBD_Proj_Baranov.Models;
using SRBD_Proj_Baranov.Repositories;

namespace SRBD_Proj_Baranov.Controllers;

[ApiController]
[Route("api/players")]
public class PlayersController(PlayersRepository players) : ControllerBase
{
    [HttpGet]
    public Task<PagedResult<Player>> GetAll([FromQuery] PlayerQuery query) => players.GetPageAsync(query);

    [HttpGet("{id:int}")]
    public async Task<ActionResult<Player>> Get(int id) =>
        await players.GetByIdAsync(id) is { } p ? p : NotFound();

    [HttpPut("{id:int}")]
    public async Task<ActionResult<Player>> Update(int id, PlayerRequest request)
    {
        if (!User.IsAdmin() && User.GetPlayerId() != id)
            return Forbid();
        return await players.UpdateAsync(id, request with { Username = request.Username.Trim() }) is { } p ? p : NotFound();
    }

    [Authorize(Roles = "Admin")]
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        if (User.GetPlayerId() == id)
            return Problem(statusCode: StatusCodes.Status400BadRequest, title: "Не можна видалити власний акаунт.");
        await players.DeleteAsync(id);
        return NoContent();
    }

    [HttpGet("{id:int}/most-won-game")]
    public async Task<ActionResult<Game?>> MostWonGame(int id)
    {
        if (await players.GetByIdAsync(id) is null)
            return NotFound();
        return await players.GetMostWonGameAsync(id) is { } g ? g : NoContent();
    }

    [HttpGet("{id:int}/history")]
    public async Task<ActionResult<PagedResult<PlayerHistoryItem>>> History(int id, [FromQuery] HistoryQuery query)
    {
        if (await players.GetByIdAsync(id) is null)
            return NotFound();
        return Ok(await players.GetHistoryAsync(id, query));
    }

    [HttpGet("{id:int}/games")]
    public async Task<ActionResult<IEnumerable<Game>>> PlayedGames(int id)
    {
        if (await players.GetByIdAsync(id) is null)
            return NotFound();
        return Ok(await players.GetPlayedGamesAsync(id));
    }

    [HttpGet("{id:int}/winrate")]
    public async Task<ActionResult<WinRateResponse>> WinRate(int id, [FromQuery] int? gameId)
    {
        if (await players.GetByIdAsync(id) is null)
            return NotFound();
        return new WinRateResponse(id, gameId, await players.GetWinRateAsync(id, gameId));
    }
}
