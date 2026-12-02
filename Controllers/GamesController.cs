using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SRBD_Proj_Baranov.Models;
using SRBD_Proj_Baranov.Repositories;

namespace SRBD_Proj_Baranov.Controllers;

[ApiController]
[Route("api/games")]
public class GamesController(GamesRepository games) : ControllerBase
{
    [HttpGet]
    public Task<PagedResult<GameWithStats>> GetAll([FromQuery] GameQuery query) => games.GetPageAsync(query);

    [HttpGet("lookup")]
    public Task<IEnumerable<Game>> Lookup() => games.GetLookupAsync();

    [HttpGet("{id:int}")]
    public async Task<ActionResult<Game>> Get(int id) =>
        await games.GetByIdAsync(id) is { } g ? g : NotFound();

    [Authorize(Roles = "Admin")]
    [HttpPost]
    public async Task<ActionResult<Game>> Create(GameRequest request)
    {
        var game = await games.CreateAsync(request);
        return CreatedAtAction(nameof(Get), new { id = game.GameId }, game);
    }

    [Authorize(Roles = "Admin")]
    [HttpPut("{id:int}")]
    public async Task<ActionResult<Game>> Update(int id, GameRequest request) =>
        await games.UpdateAsync(id, request) is { } g ? g : NotFound();

    [Authorize(Roles = "Admin")]
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        await games.DeleteAsync(id);
        return NoContent();
    }

    [HttpGet("{id:int}/leaderboard")]
    public async Task<ActionResult<IEnumerable<LeaderboardEntry>>> Leaderboard(int id)
    {
        if (await games.GetByIdAsync(id) is null)
            return NotFound();
        return Ok(await games.GetLeaderboardAsync(id));
    }
}
