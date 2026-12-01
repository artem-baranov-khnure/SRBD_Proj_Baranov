using Microsoft.AspNetCore.Mvc;
using SRBD_Proj_Baranov.Auth;
using SRBD_Proj_Baranov.Models;
using SRBD_Proj_Baranov.Repositories;

namespace SRBD_Proj_Baranov.Controllers;

[ApiController]
[Route("api/invitations")]
public class InvitationsController(SessionsRepository sessions) : ControllerBase
{
    [HttpGet]
    public Task<IEnumerable<Invitation>> Mine() => sessions.GetInvitationsAsync(User.GetPlayerId());
}
