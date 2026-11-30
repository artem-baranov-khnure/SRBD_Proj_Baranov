using SRBD_Proj_Baranov.Repositories;

namespace SRBD_Proj_Baranov.Auth;

public static class AdminSeeder
{
    // BCrypt hashes can't be produced in the SQL seed, so the first admin is created here.
    public static async Task SeedAsync(IServiceProvider services)
    {
        using var scope = services.CreateScope();
        var config = scope.ServiceProvider.GetRequiredService<IConfiguration>();
        var logger = scope.ServiceProvider.GetRequiredService<ILogger<Program>>();
        var username = config["Seed:AdminUsername"];
        var password = config["Seed:AdminPassword"];
        if (string.IsNullOrWhiteSpace(username) || string.IsNullOrWhiteSpace(password))
            return;

        try
        {
            var users = scope.ServiceProvider.GetRequiredService<UsersRepository>();
            if (await users.AnyAdminAsync())
                return;

            await users.CreateAsync(username, BCrypt.Net.BCrypt.HashPassword(password), "Admin", null);
            logger.LogInformation("Seeded admin user '{Username}'", username);
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Admin seeding skipped: database unavailable");
        }
    }
}
