using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SRBD_Proj_Baranov.Models;
using SRBD_Proj_Baranov.Repositories;

namespace SRBD_Proj_Baranov.Controllers;

[ApiController]
[Route("api/stats")]
public class StatsController(StatsRepository stats) : ControllerBase
{
    [HttpGet("players")]
    public Task<IEnumerable<PlayerOverallStats>> Players() => stats.GetPlayerStatsAsync();

    [Authorize(Roles = "Admin")]
    [HttpPost("recalculate-all")]
    public Task<IEnumerable<PlayerOverallStats>> RecalculateAll() => stats.RecalculateAllAsync();
}
