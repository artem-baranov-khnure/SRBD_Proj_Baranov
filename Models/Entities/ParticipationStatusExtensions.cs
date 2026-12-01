namespace SRBD_Proj_Baranov.Models;

public static class ParticipationStatusExtensions
{
    public static bool IsActive(this ParticipationStatus status) =>
        status is ParticipationStatus.Participant or ParticipationStatus.Editor;
}
