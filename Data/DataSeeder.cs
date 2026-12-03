using SRBD_Proj_Baranov.Models;
using SRBD_Proj_Baranov.Repositories;

namespace SRBD_Proj_Baranov.Data;

// Seeds an empty database through the same repositories (and therefore the same procedures,
// triggers and validation) that the API uses. Dates are relative to today, so planned sessions stay planned.
public class DataSeeder(
    UsersRepository users,
    GamesRepository games,
    SessionsRepository sessions,
    IConfiguration configuration,
    ILogger<DataSeeder> logger)
{
    private static readonly string[] PlayerNames = ["artem", "olena", "max", "iryna", "dmytro", "sofia", "taras", "andriy"];

    private static readonly GameRequest[] Games =
    [
        new("Catan", 3, 4, "Торгуйте, будуйте й заселяйте острів."),
        new("Carcassonne", 2, 5, "Викладайте плитки й складайте середньовічні землі."),
        new("Ticket to Ride", 2, 5, "Будуйте залізничні маршрути на мапі."),
        new("Azul", 2, 4, "Збирайте кольорові плитки, щоб прикрасити стіну палацу."),
        new("7 Wonders", 3, 7, "Обирайте карти й розвивайте давню цивілізацію."),
        new("Splendor", 2, 4, "Збирайте самоцвіти й купуйте карти розвитку."),
        new("Codenames", 4, 8, "Командна гра в асоціації: знайдіть своїх агентів за підказками.")
    ];

    // Finished sessions are listed oldest first: FinishedAt follows this order (most-won game tie-break).
    private static readonly SeedSession[] Sessions =
    [
        new("Catan", -84, 18, "artem", [("artem", 10), ("olena", 8), ("max", 7)], true),
        new("Catan", -77, 18, "olena", [("olena", 10), ("artem", 9), ("iryna", 6), ("dmytro", 5)], true),
        new("Carcassonne", -73, 17, "max", [("max", 98), ("artem", 120)], true),
        new("Ticket to Ride", -70, 19, "sofia", [("sofia", 87), ("olena", 105), ("max", 111)], true),
        new("Azul", -65, 16, "iryna", [("iryna", 72), ("artem", 64), ("dmytro", 58), ("sofia", 64)], true),
        new("7 Wonders", -58, 20, "artem",
            [("artem", 55), ("olena", 48), ("max", 61), ("iryna", 50), ("dmytro", 44), ("sofia", 59), ("taras", 52)], true,
            Notes: "Повний стіл — 7 гравців."),
        new("Catan", -51, 18, "taras", [("taras", 6), ("artem", 10), ("max", 9)], true),
        new("Carcassonne", -45, 17, "artem", [("artem", 134), ("olena", 134), ("iryna", 110)], true,
            Notes: "Нічия — перемогли обоє."),
        new("Azul", -37, 16, "max", [("max", 80), ("dmytro", 67)], true),
        new("Splendor", -28, 19, "olena", [("olena", 15), ("sofia", 12), ("taras", 16)], true),
        new("Ticket to Ride", -14, 19, "artem", [("artem", 92), ("max", 101), ("sofia", 88), ("taras", 76)], true,
            Pending: ["dmytro"], Notes: "Дмитро не відповів — запрошення відхилено автоматично."),
        new("Azul", -7, 16, "artem", [("artem", 77), ("iryna", 70), ("olena", 66)], true),

        new("Ticket to Ride", 0, 2, "artem", [("artem", 98), ("olena", 104), ("taras", 87)], false,
            Pending: ["dmytro"], Editors: ["olena"], Notes: "Рахунки введено — можна завершувати."),
        new("Catan", 0, 1, "artem", [("artem", 4), ("max", null)], false,
            Pending: ["iryna"], Declined: ["taras"], Notes: "Бракує гравця та рахунку."),
        new("7 Wonders", 0, 3, "max", [("max", 30), ("artem", 27), ("iryna", 25)], false),

        new("Azul", 2, 18, "sofia", [("sofia", null), ("dmytro", null)], false, Pending: ["artem"]),
        new("Splendor", 5, 19, "olena", [("olena", null)], false, Pending: ["artem", "max"]),
        new("Carcassonne", 3, 17, "artem", [("artem", null), ("max", null)], false,
            Pending: ["olena"], Notes: "Вечір плиток у п’ятницю.")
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

        var now = DateTime.Now;
        foreach (var s in Sessions)
        {
            var creator = playerIds[s.Creator];
            var accepted = s.Players.Select(p => p.Player).Where(p => p != s.Creator).ToList();
            var declined = s.Declined ?? [];
            var playedAt = s.Day == 0
                ? now.AddHours(-s.Hour)
                : now.Date.AddDays(s.Day).AddHours(s.Hour);

            var sessionId = await sessions.CreateAsync(creator, new CreateSessionRequest(
                gameIds[s.Game], accepted.Concat(declined).Select(p => playerIds[p]).ToList(), playedAt.ToUniversalTime(), s.Notes));

            foreach (var player in accepted)
                await sessions.RespondAsync(sessionId, playerIds[player], accept: true);

            foreach (var player in declined)
                await sessions.RespondAsync(sessionId, playerIds[player], accept: false);

            foreach (var player in s.Pending ?? [])
                await sessions.InviteAsync(sessionId, playerIds[player], creator, creator);

            foreach (var player in s.Editors ?? [])
                await sessions.SetParticipationStatusAsync(sessionId, playerIds[player], ParticipationStatus.Editor, creator);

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
