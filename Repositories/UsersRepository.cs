using System.Data;
using Dapper;
using SRBD_Proj_Baranov.Data;
using SRBD_Proj_Baranov.Models;

namespace SRBD_Proj_Baranov.Repositories;

public class UsersRepository(SqlConnectionFactory db)
{
    private const string SelectUsers = "SELECT u.* FROM dbo.AppUsers u";

    public async Task<PagedResult<AppUser>> GetPageAsync(UserQuery q)
    {
        await using var conn = db.Create();
        return await conn.QueryPageAsync<AppUser>(
            """
            FROM dbo.AppUsers u
            WHERE (@Search IS NULL OR u.Username LIKE '%' + @Search + '%')
              AND (@UserRole IS NULL OR u.UserRole = @UserRole)
            """,
            "u.Username", q, new { Search = PageQuery.Term(q.Search), UserRole = PageQuery.Term(q.Role) });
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
            new { Username = username, PasswordHash = passwordHash, UserRole = role },
            commandType: CommandType.StoredProcedure);
    }

    public async Task<AppUser?> SetRoleAsync(int id, string role)
    {
        await using var conn = db.Create();
        await conn.ExecuteAsync("UPDATE dbo.AppUsers SET UserRole = @role WHERE UserId = @id", new { id, role });
        return await conn.QuerySingleOrDefaultAsync<AppUser>($"{SelectUsers} WHERE u.UserId = @id", new { id });
    }

    public async Task<bool> AnyAsync()
    {
        await using var conn = db.Create();
        return await conn.ExecuteScalarAsync<bool>(
            "SELECT CAST(CASE WHEN EXISTS (SELECT 1 FROM dbo.AppUsers) THEN 1 ELSE 0 END AS BIT)");
    }
}
