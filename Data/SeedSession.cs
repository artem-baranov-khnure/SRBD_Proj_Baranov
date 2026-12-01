namespace SRBD_Proj_Baranov.Data;

public record SeedSession(
    string Game,
    string PlayedAt,
    string Creator,
    (string Player, int? Score)[] Players,
    bool Finish,
    string[]? PendingInvites = null);
