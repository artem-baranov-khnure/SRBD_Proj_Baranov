namespace SRBD_Proj_Baranov.Data;

/// <param name="Day">Days from today (negative = past).</param>
/// <param name="Hour">Local hour of day; for Day = 0 it is hours before now.</param>
/// <param name="Players">Creator first; everyone listed accepted the invitation.</param>
public record SeedSession(
    string Game,
    int Day,
    int Hour,
    string Creator,
    (string Player, int? Score)[] Players,
    bool Finish,
    string[]? Pending = null,
    string[]? Declined = null,
    string[]? Editors = null,
    string? Notes = null);
