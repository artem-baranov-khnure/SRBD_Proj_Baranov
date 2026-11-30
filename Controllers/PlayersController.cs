using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SRBD_Proj_Baranov.Models;
using SRBD_Proj_Baranov.Repositories;

namespace SRBD_Proj_Baranov.Controllers;

[ApiController]
[Route("api/players")]
public class PlayersController(PlayersRepository players) : ControllerBase
{
    [HttpGet]
    public Task<IEnumerable<Player>> GetAll() => players.GetAllAsync();

    [HttpGet("{id:int}")]
    public async Task<ActionResult<Player>> Get(int id) =>
        await players.GetByIdAsync(id) is { } p ? p : NotFound();

    [Authorize(Roles = "Admin")]
    [HttpPost]
    public async Task<ActionResult<Player>> Create(PlayerRequest request)
    {
        var player = await players.CreateAsync(request);
        return CreatedAtAction(nameof(Get), new { id = player.PlayerId }, player);
    }

    [Authorize(Roles = "Admin")]
    [HttpPut("{id:int}")]
    public async Task<ActionResult<Player>> Update(int id, PlayerRequest request) =>
        await players.UpdateAsync(id, request) is { } p ? p : NotFound();

    [Authorize(Roles = "Admin")]
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id) =>
        await players.DeleteAsync(id) ? NoContent() : NotFound();

    [HttpGet("{id:int}/most-won-game")]
    public async Task<ActionResult<Game?>> MostWonGame(int id)
    {
        if (await players.GetByIdAsync(id) is null)
            return NotFound();
        return await players.GetMostWonGameAsync(id) is { } g ? g : NoContent();
    }

    [HttpGet("{id:int}/history")]
    public async Task<ActionResult<IEnumerable<PlayerHistoryItem>>> History(int id)
    {
        if (await players.GetByIdAsync(id) is null)
            return NotFound();
        return Ok(await players.GetHistoryAsync(id));
    }

    [HttpGet("{id:int}/winrate")]
    public async Task<ActionResult<WinRateResponse>> WinRate(int id, [FromQuery] int? gameId)
    {
        if (await players.GetByIdAsync(id) is null)
            return NotFound();
        return new WinRateResponse(id, gameId, await players.GetWinRateAsync(id, gameId));
    }
}
