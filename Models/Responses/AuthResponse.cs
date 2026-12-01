namespace SRBD_Proj_Baranov.Models;

public record AuthResponse(string Token, DateTime ExpiresAt, UserDto User);
