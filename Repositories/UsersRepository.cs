using Dapper;
using SRBD_Proj_Baranov.Data;
using SRBD_Proj_Baranov.Models;

namespace SRBD_Proj_Baranov.Repositories;

public class UsersRepository(SqlConnectionFactory db)
{
    public async Task<IEnumerable<AppUser>> GetAllAsync()
    {
        await using var conn = db.Create();
        return await conn.QueryAsync<AppUser>("SELECT * FROM dbo.AppUsers ORDER BY Username");
    }

    public async Task<AppUser?> GetByIdAsync(int id)
    {
        await using var conn = db.Create();
        return await conn.QuerySingleOrDefaultAsync<AppUser>("SELECT * FROM dbo.AppUsers WHERE UserId = @id", new { id });
    }

    public async Task<AppUser?> GetByUsernameAsync(string username)
    {
        await using var conn = db.Create();
        return await conn.QuerySingleOrDefaultAsync<AppUser>(
            "SELECT * FROM dbo.AppUsers WHERE Username = @username", new { username });
    }

    public async Task<AppUser> CreateAsync(string username, string passwordHash, string role, int? playerId)
    {
        await using var conn = db.Create();
        return await conn.QuerySingleAsync<AppUser>(
            """
            INSERT INTO dbo.AppUsers (Username, PasswordHash, Role, PlayerId)
            OUTPUT INSERTED.*
            VALUES (@username, @passwordHash, @role, @playerId)
            """,
            new { username, passwordHash, role, playerId });
    }

    public async Task<AppUser?> SetRoleAsync(int id, string role)
    {
        await using var conn = db.Create();
        return await conn.QuerySingleOrDefaultAsync<AppUser>(
            "UPDATE dbo.AppUsers SET Role = @role OUTPUT INSERTED.* WHERE UserId = @id", new { id, role });
    }

    public async Task<bool> AnyAdminAsync()
    {
        await using var conn = db.Create();
        return await conn.ExecuteScalarAsync<bool>(
            "SELECT CAST(CASE WHEN EXISTS (SELECT 1 FROM dbo.AppUsers WHERE Role = 'Admin') THEN 1 ELSE 0 END AS BIT)");
    }
}
