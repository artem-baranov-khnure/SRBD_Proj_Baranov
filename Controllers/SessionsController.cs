using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SRBD_Proj_Baranov.Models;
using SRBD_Proj_Baranov.Repositories;

namespace SRBD_Proj_Baranov.Controllers;

[ApiController]
[Route("api/sessions")]
public class SessionsController(SessionsRepository sessions) : ControllerBase
{
    [HttpGet]
    public Task<IEnumerable<SessionSummary>> GetAll([FromQuery] int? gameId, [FromQuery] string? status) =>
        sessions.GetAllAsync(gameId, status);

    [HttpGet("{id:int}")]
    public Task<ActionResult<SessionDetails>> Get(int id) => Details(id);

    [Authorize(Roles = "Admin")]
    [HttpPost]
    public async Task<ActionResult<SessionDetails>> Create(CreateSessionRequest request)
    {
        var id = await sessions.CreateAsync(request);
        return CreatedAtAction(nameof(Get), new { id }, (await sessions.GetByIdAsync(id))!);
    }

    [Authorize(Roles = "Admin")]
    [HttpPut("{id:int}")]
    public async Task<ActionResult<SessionDetails>> Update(int id, UpdateSessionRequest request) =>
        await sessions.UpdateAsync(id, request) ? await Details(id) : NotFound();

    [Authorize(Roles = "Admin")]
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        await sessions.DeleteAsync(id);
        return NoContent();
    }

    [Authorize(Roles = "Admin")]
    [HttpPost("{id:int}/participants")]
    public async Task<ActionResult<SessionDetails>> AddParticipant(int id, AddParticipantRequest request)
    {
        await sessions.AddParticipantAsync(id, request);
        return await Details(id);
    }

    [Authorize(Roles = "Admin")]
    [HttpPut("{id:int}/participants/{playerId:int}")]
    public async Task<ActionResult<SessionDetails>> SetScore(int id, int playerId, ScoreRequest request)
    {
        await sessions.SetScoreAsync(id, playerId, request.Score);
        return await Details(id);
    }

    [Authorize(Roles = "Admin")]
    [HttpDelete("{id:int}/participants/{playerId:int}")]
    public async Task<ActionResult<SessionDetails>> RemoveParticipant(int id, int playerId)
    {
        await sessions.RemoveParticipantAsync(id, playerId);
        return await Details(id);
    }

    [Authorize(Roles = "Admin")]
    [HttpPost("{id:int}/finish")]
    public async Task<ActionResult<SessionDetails>> Finish(int id)
    {
        await sessions.FinishAsync(id);
        return await Details(id);
    }

    [Authorize(Roles = "Admin")]
    [HttpPost("{id:int}/reopen")]
    public async Task<ActionResult<SessionDetails>> Reopen(int id)
    {
        await sessions.ReopenAsync(id);
        return await Details(id);
    }

    [Authorize(Roles = "Admin")]
    [HttpPost("{id:int}/recalculate-winrates")]
    public async Task<ActionResult<IEnumerable<SessionWinrate>>> RecalculateWinrates(int id) =>
        Ok(await sessions.RecalculateWinratesAsync(id));

    [HttpGet("{id:int}/every-nth-score")]
    public async Task<ActionResult<IEnumerable<EveryNthScore>>> EveryNthScore(int id, [FromQuery] int step = 2)
    {
        if (step < 1)
            return Problem(statusCode: StatusCodes.Status400BadRequest, title: "Step must be at least 1.");

        var session = await sessions.GetByIdAsync(id);
        if (session is null)
            return NotFound();
        if (session.Status != "Finished")
            return Problem(statusCode: StatusCodes.Status400BadRequest, title: "Game session is not finished.");

        return Ok(await sessions.GetEveryNthScoreAsync(id, step));
    }

    private async Task<ActionResult<SessionDetails>> Details(int id) =>
        await sessions.GetByIdAsync(id) is { } s ? s : NotFound();
}
