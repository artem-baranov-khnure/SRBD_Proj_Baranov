using Microsoft.AspNetCore.Mvc;
using SRBD_Proj_Baranov.Auth;
using SRBD_Proj_Baranov.Models;
using SRBD_Proj_Baranov.Repositories;

namespace SRBD_Proj_Baranov.Controllers;

[ApiController]
[Route("api/sessions")]
public class SessionsController(SessionsRepository sessions) : ControllerBase
{
    [HttpGet]
    public Task<IEnumerable<SessionSummary>> GetAll(
        [FromQuery] int? gameId, [FromQuery] string? status, [FromQuery] int? playerId,
        [FromQuery] bool mine = false, [FromQuery] string? search = null) =>
        sessions.GetAllAsync(new SessionFilter(gameId, status, mine ? User.GetPlayerId() : playerId, search));

    [HttpGet("{id:int}")]
    public Task<ActionResult<SessionDetails>> Get(int id) => Details(id);

    [HttpPost]
    public async Task<ActionResult<SessionDetails>> Create(CreateSessionRequest request)
    {
        var id = await sessions.CreateAsync(User.GetPlayerId(), request);
        var created = await Details(id);
        return CreatedAtAction(nameof(Get), new { id }, created.Value);
    }

    [HttpPut("{id:int}")]
    public async Task<ActionResult<SessionDetails>> Update(int id, UpdateSessionRequest request)
    {
        await sessions.UpdateAsync(id, request, User.GetSessionActor());
        return await Details(id);
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        await sessions.DeleteAsync(id, User.GetSessionActor());
        return NoContent();
    }

    [HttpPost("{id:int}/invites")]
    public async Task<ActionResult<SessionDetails>> Invite(int id, InviteRequest request)
    {
        await sessions.InviteAsync(id, request.PlayerId, User.GetSessionActor());
        return await Details(id);
    }

    [HttpPost("{id:int}/respond")]
    public async Task<ActionResult<SessionDetails>> Respond(int id, RespondRequest request)
    {
        await sessions.RespondAsync(id, User.GetPlayerId(), request.Accept);
        return await Details(id);
    }

    [HttpPost("{id:int}/leave")]
    public async Task<IActionResult> Leave(int id)
    {
        await sessions.LeaveAsync(id, User.GetPlayerId());
        return NoContent();
    }

    [HttpDelete("{id:int}/participants/{playerId:int}")]
    public async Task<ActionResult<SessionDetails>> RemoveParticipant(int id, int playerId)
    {
        await sessions.RemoveParticipantAsync(id, playerId, User.GetSessionActor());
        return await Details(id);
    }

    [HttpPut("{id:int}/participants/{playerId:int}/score")]
    public async Task<ActionResult<SessionDetails>> SetScore(int id, int playerId, ScoreRequest request)
    {
        await sessions.SetScoreAsync(id, playerId, request.Score, User.GetSessionActor());
        return await Details(id);
    }

    [HttpPut("{id:int}/participants/{playerId:int}/role")]
    public async Task<ActionResult<SessionDetails>> SetRole(int id, int playerId, RoleChangeRequest request)
    {
        if (!request.Status.IsActive())
            return Problem(statusCode: StatusCodes.Status400BadRequest, title: "Role must be Participant or Editor.");

        await sessions.SetRoleAsync(id, playerId, request.Status, User.GetSessionActor());
        return await Details(id);
    }

    [HttpPost("{id:int}/finish")]
    public async Task<ActionResult<SessionDetails>> Finish(int id)
    {
        await sessions.FinishAsync(id, User.GetSessionActor());
        return await Details(id);
    }

    [HttpPost("{id:int}/reopen")]
    public async Task<ActionResult<SessionDetails>> Reopen(int id)
    {
        await sessions.ReopenAsync(id, User.GetSessionActor());
        return await Details(id);
    }

    [HttpPost("{id:int}/recalculate-winrates")]
    public async Task<ActionResult<IEnumerable<SessionWinrate>>> RecalculateWinrates(int id) =>
        Ok(await sessions.RecalculateWinratesAsync(id));

    [HttpGet("{id:int}/game-winrates")]
    public async Task<ActionResult<IEnumerable<GameWinrate>>> GameWinrates(int id)
    {
        if (await sessions.GetByIdAsync(id) is null)
            return NotFound();
        return Ok(await sessions.GetGameWinratesAsync(id));
    }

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

    private async Task<ActionResult<SessionDetails>> Details(int id)
    {
        var session = await sessions.GetByIdAsync(id);
        if (session is null)
            return NotFound();

        var me = User.GetPlayerId();
        session.MyStatus = session.Participants.FirstOrDefault(p => p.PlayerId == me)?.Status;
        session.CanEdit = User.IsAdmin() || session.MyStatus == ParticipationStatus.Editor;
        return session;
    }
}
