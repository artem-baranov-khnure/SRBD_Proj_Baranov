using System.Data;
using Dapper;
using SRBD_Proj_Baranov.Data;
using SRBD_Proj_Baranov.Models;

namespace SRBD_Proj_Baranov.Repositories;

public class StatsRepository(SqlConnectionFactory db)
{
    public async Task<IEnumerable<PlayerOverallStats>> GetPlayerStatsAsync()
    {
        await using var conn = db.Create();
        return await conn.QueryAsync<PlayerOverallStats>(
            "SELECT * FROM dbo.vw_PlayerOverallStats ORDER BY WinRate DESC, TotalWins DESC, Username");
    }

    public async Task<IEnumerable<PlayerOverallStats>> RecalculateAllAsync()
    {
        await using var conn = db.Create();
        return await conn.QueryAsync<PlayerOverallStats>("dbo.usp_RecalculateAllStats", commandType: CommandType.StoredProcedure);
    }
}
