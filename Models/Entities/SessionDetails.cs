namespace SRBD_Proj_Baranov.Models;

public class SessionDetails : SessionSummary
{
    public List<Participant> Participants { get; set; } = [];
    public ParticipationStatus? MyStatus { get; set; }
    public bool CanEdit { get; set; }
}
