namespace SRBD_Proj_Baranov.Repositories;

public record SessionFilter(int? GameId, string? Status, int? ParticipantPlayerId, string? Search);
