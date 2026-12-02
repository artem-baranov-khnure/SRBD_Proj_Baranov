export type Role = 'Admin' | 'User';
export type SessionStatus = 'Planned' | 'InProgress' | 'Finished';
export type ParticipationStatus = 'Invited' | 'Declined' | 'Participant' | 'Editor';

export interface PagedResult<T> {
  items: T[];
  totalCount: number;
  page: number;
  pageSize: number;
}

export const isActive = (s: ParticipationStatus | null | undefined) => s === 'Participant' || s === 'Editor';

export interface User {
  userId: number;
  username: string;
  role: Role;
  playerId: number;
  createdAt: string;
}

export interface AuthResponse {
  token: string;
  expiresAt: string;
  user: User;
}

export interface Player {
  playerId: number;
  username: string;
  createdAt: string;
  gamesPlayed: number;
  wins: number;
  winRate: number;
}

export interface Game {
  gameId: number;
  name: string;
  minPlayers: number;
  maxPlayers: number;
  description: string | null;
}

export interface GameWithStats extends Game {
  sessionCount: number;
  lastPlayedAt: string | null;
}

export interface GameRequest {
  name: string;
  minPlayers: number;
  maxPlayers: number;
  description: string | null;
}

export interface SessionSummary {
  sessionId: number;
  gameId: number;
  gameName: string;
  minPlayers: number;
  maxPlayers: number;
  createdByPlayerId: number | null;
  createdByUsername: string | null;
  playedAt: string;
  sessionStatus: SessionStatus;
  finishedAt: string | null;
  notes: string | null;
  participantCount: number;
  invitedCount: number;
  topScore: number | null;
  playerNames: string | null;
  winnerNames: string | null;
}

export interface Participant {
  playerId: number;
  username: string;
  participationStatus: ParticipationStatus;
  invitedByPlayerId: number | null;
  invitedByUsername: string | null;
  score: number | null;
  isWinner: boolean;
  place: number | null;
}

export interface SessionDetails extends SessionSummary {
  participants: Participant[];
  myStatus: ParticipationStatus | null;
  canEdit: boolean;
}

export interface CreateSessionRequest {
  gameId: number;
  invitePlayerIds: number[];
  playedAt: string | null;
  notes: string | null;
}

export interface Invitation {
  sessionId: number;
  gameId: number;
  gameName: string;
  playedAt: string;
  invitedByPlayerId: number | null;
  invitedByUsername: string | null;
  participantCount: number;
  maxPlayers: number;
}

export interface PlayerHistoryItem {
  sessionId: number;
  gameId: number;
  gameName: string;
  playedAt: string;
  sessionStatus: SessionStatus;
  participationStatus: ParticipationStatus;
  score: number | null;
  isWinner: boolean;
  participantCount: number;
}

export interface LeaderboardEntry {
  place: number;
  playerId: number;
  username: string;
  gamesPlayed: number;
  wins: number;
  winRate: number;
}

export interface GameWinrate {
  playerId: number;
  username: string;
  gameId: number;
  gamesPlayed: number;
  wins: number;
  winRate: number;
}

export interface EveryNthScore {
  place: number;
  playerId: number;
  username: string;
  score: number | null;
  isWinner: boolean;
}

export interface SessionWinrate {
  playerId: number;
  username: string;
  gameId: number;
  gamesPlayed: number;
  wins: number;
  winRate: number;
  overallWinRate: number;
}

export interface WinRateResponse {
  playerId: number;
  gameId: number | null;
  winRate: number;
}

export interface PlayerOverallStats {
  playerId: number;
  username: string;
  createdAt: string;
  gamesPlayed: number;
  wins: number;
  losses: number;
  winRate: number;
  distinctGamesPlayed: number;
  place: number;
}

export interface ProblemDetails {
  title?: string;
  detail?: string;
  status?: number;
  errors?: Record<string, string[]>;
  sqlErrorNumber?: number;
}
