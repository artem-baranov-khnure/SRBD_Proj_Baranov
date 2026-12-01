using System.Data;
using Dapper;
using SRBD_Proj_Baranov.Data;
using SRBD_Proj_Baranov.Models;

namespace SRBD_Proj_Baranov.Repositories;

public class UsersRepository(SqlConnectionFactory db)
{
    private const string SelectUsers =
        "SELECT u.*, p.Nickname FROM dbo.AppUsers u JOIN dbo.Players p ON p.PlayerId = u.PlayerId";

    public async Task<IEnumerable<AppUser>> GetAllAsync()
    {
        await using var conn = db.Create();
        return await conn.QueryAsync<AppUser>($"{SelectUsers} ORDER BY u.Username");
    }

    public async Task<AppUser?> GetByIdAsync(int id)
    {
        await using var conn = db.Create();
        return await conn.QuerySingleOrDefaultAsync<AppUser>($"{SelectUsers} WHERE u.UserId = @id", new { id });
    }

    public async Task<AppUser?> GetByUsernameAsync(string username)
    {
        await using var conn = db.Create();
        return await conn.QuerySingleOrDefaultAsync<AppUser>($"{SelectUsers} WHERE u.Username = @username", new { username });
    }

    public async Task<AppUser> RegisterAsync(string username, string passwordHash, string role)
    {
        await using var conn = db.Create();
        return await conn.QuerySingleAsync<AppUser>(
            "dbo.usp_RegisterUser",
            new { Username = username, PasswordHash = passwordHash, Role = role },
            commandType: CommandType.StoredProcedure);
    }

    public async Task<AppUser?> SetRoleAsync(int id, string role)
    {
        await using var conn = db.Create();
        await conn.ExecuteAsync("UPDATE dbo.AppUsers SET Role = @role WHERE UserId = @id", new { id, role });
        return await conn.QuerySingleOrDefaultAsync<AppUser>($"{SelectUsers} WHERE u.UserId = @id", new { id });
    }

    public async Task<bool> AnyAsync()
    {
        await using var conn = db.Create();
        return await conn.ExecuteScalarAsync<bool>(
            "SELECT CAST(CASE WHEN EXISTS (SELECT 1 FROM dbo.AppUsers) THEN 1 ELSE 0 END AS BIT)");
    }
}
