using SRBD_Proj_Baranov.Models;
using SRBD_Proj_Baranov.Repositories;

namespace SRBD_Proj_Baranov.Data;

public class SeedOptions
{
    public bool Enabled { get; set; }
    public string AdminUsername { get; set; } = "admin";
    public string AdminPassword { get; set; } = "";
    public string PlayerPassword { get; set; } = "";
}

// Seeds an empty database through the same repositories (and therefore the same procedures,
// triggers and validation) that the API uses.
public class DataSeeder(
    UsersRepository users,
    GamesRepository games,
    SessionsRepository sessions,
    IConfiguration configuration,
    ILogger<DataSeeder> logger)
{
    private static readonly string[] PlayerNames = ["artem", "olena", "max", "iryna", "dmytro", "sofia", "taras"];

    private static readonly GameRequest[] Games =
    [
        new("Catan", 3, 4, "Trade, build and settle the island."),
        new("Carcassonne", 2, 5, "Tile-laying game of medieval landscapes."),
        new("Ticket to Ride", 2, 5, "Build train routes across the map."),
        new("Azul", 2, 4, "Draft colorful tiles to decorate a palace wall."),
        new("7 Wonders", 3, 7, "Draft cards to develop an ancient civilization."),
        new("Splendor", 2, 4, "Collect gems and build an engine of development cards.")
    ];

    private record SeedSession(string Game, string PlayedAt, string Creator, (string Player, int? Score)[] Players, bool Finish, string[]? PendingInvites = null);

    private static readonly SeedSession[] Sessions =
    [
        new("Catan", "2026-09-01 18:00", "artem", [("artem", 10), ("olena", 8), ("max", 7)], true),
        new("Catan", "2026-09-08 18:00", "olena", [("olena", 10), ("artem", 9), ("iryna", 6), ("dmytro", 5)], true),
        new("Carcassonne", "2026-09-12 17:00", "max", [("max", 98), ("artem", 120)], true),
        new("Ticket to Ride", "2026-09-15 19:00", "sofia", [("sofia", 87), ("olena", 105), ("max", 111)], true),
        new("Azul", "2026-09-20 16:00", "iryna", [("iryna", 72), ("artem", 64), ("dmytro", 58), ("sofia", 64)], true),
        new("7 Wonders", "2026-09-27 20:00", "artem",
            [("artem", 55), ("olena", 48), ("max", 61), ("iryna", 50), ("dmytro", 44), ("sofia", 59), ("taras", 52)], true),
        new("Catan", "2026-10-04 18:00", "taras", [("taras", 6), ("artem", 10), ("max", 9)], true),
        new("Carcassonne", "2026-10-10 17:00", "artem", [("artem", 134), ("olena", 134), ("iryna", 110)], true),
        new("Azul", "2026-10-18 16:00", "max", [("max", 80), ("dmytro", 67)], true),
        new("Splendor", "2026-11-05 19:00", "olena", [("olena", 15), ("sofia", 12), ("taras", 16)], true),
        new("Ticket to Ride", "2026-11-28 19:00", "olena", [("olena", null), ("artem", null), ("taras", null)], false),
        new("7 Wonders", "2026-12-05 18:00", "max", [("max", null), ("iryna", null)], false, ["artem", "sofia"]),
        new("Catan", "2026-12-07 18:00", "sofia", [("sofia", null)], false, ["artem"])
    ];

    public async Task SeedAsync()
    {
        var options = configuration.GetSection("Seed").Get<SeedOptions>() ?? new SeedOptions();
        if (!options.Enabled || string.IsNullOrEmpty(options.AdminPassword) || string.IsNullOrEmpty(options.PlayerPassword))
            return;

        if (await users.AnyAsync())
            return;

        logger.LogInformation("Seeding database");

        await users.RegisterAsync(options.AdminUsername, BCrypt.Net.BCrypt.HashPassword(options.AdminPassword), "Admin");

        var playerHash = BCrypt.Net.BCrypt.HashPassword(options.PlayerPassword);
        var playerIds = new Dictionary<string, int>();
        foreach (var name in PlayerNames)
            playerIds[name] = (await users.RegisterAsync(name, playerHash, "User")).PlayerId;

        var gameIds = new Dictionary<string, int>();
        foreach (var game in Games)
            gameIds[game.Name] = (await games.CreateAsync(game)).GameId;

        foreach (var s in Sessions)
        {
            var creator = playerIds[s.Creator];
            var invitees = s.Players.Select(p => p.Player).Where(p => p != s.Creator).ToList();

            var sessionId = await sessions.CreateAsync(creator, new CreateSessionRequest(
                gameIds[s.Game], invitees.Select(p => playerIds[p]).ToList(), DateTime.Parse(s.PlayedAt), null));

            foreach (var invitee in invitees)
                await sessions.RespondAsync(sessionId, playerIds[invitee], accept: true);

            foreach (var pending in s.PendingInvites ?? [])
                await sessions.InviteAsync(sessionId, playerIds[pending], creator);

            foreach (var (player, score) in s.Players)
                if (score is not null)
                    await sessions.SetScoreAsync(sessionId, playerIds[player], score.Value, creator);

            if (s.Finish)
                await sessions.FinishAsync(sessionId, creator);
        }

        logger.LogInformation("Seeded {Players} players, {Games} games, {Sessions} sessions",
            PlayerNames.Length, Games.Length, Sessions.Length);
    }

    public static async Task RunAsync(IServiceProvider services)
    {
        using var scope = services.CreateScope();
        try
        {
            await scope.ServiceProvider.GetRequiredService<DataSeeder>().SeedAsync();
        }
        catch (Exception ex)
        {
            scope.ServiceProvider.GetRequiredService<ILogger<DataSeeder>>().LogWarning(ex, "Seeding skipped: database unavailable or seeding failed");
        }
    }
}
