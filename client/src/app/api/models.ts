export type Role = 'Admin' | 'User';
export type SessionStatus = 'Planned' | 'InProgress' | 'Finished';
export type ParticipationStatus = 'Invited' | 'Declined' | 'Participant' | 'Editor';

export const isActive = (s: ParticipationStatus | null | undefined) => s === 'Participant' || s === 'Editor';

export interface User {
  userId: number;
  username: string;
  role: Role;
  playerId: number;
  nickname: string;
  createdAt: string;
}

export interface AuthResponse {
  token: string;
  expiresAt: string;
  user: User;
}

export interface Player {
  playerId: number;
  nickname: string;
  createdAt: string;
  totalGames: number;
  totalWins: number;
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
  createdByNickname: string | null;
  playedAt: string;
  status: SessionStatus;
  finishedAt: string | null;
  notes: string | null;
  participantCount: number;
  invitedCount: number;
  topScore: number | null;
  playerNames: string | null;
  winners: string | null;
}

export interface Participant {
  playerId: number;
  nickname: string;
  status: ParticipationStatus;
  invitedByPlayerId: number | null;
  invitedByNickname: string | null;
  score: number | null;
  isWinner: boolean;
  updatedAt: string;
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
  invitedByNickname: string | null;
  invitedAt: string;
  participantCount: number;
  maxPlayers: number;
}

export interface PlayerHistoryItem {
  sessionId: number;
  gameId: number;
  gameName: string;
  playedAt: string;
  status: SessionStatus;
  participationStatus: ParticipationStatus;
  score: number | null;
  isWinner: boolean;
  participantCount: number;
}

export interface LeaderboardEntry {
  rank: number;
  playerId: number;
  nickname: string;
  gamesPlayed: number;
  wins: number;
  winRate: number;
  lastRecalculatedAt: string;
}

export interface GameWinrate {
  playerId: number;
  nickname: string;
  gameId: number;
  gamesPlayed: number;
  wins: number;
  winRate: number;
}

export interface EveryNthScore {
  position: number;
  playerId: number;
  nickname: string;
  score: number | null;
  isWinner: boolean;
}

export interface SessionWinrate {
  playerId: number;
  nickname: string;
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
  nickname: string;
  createdAt: string;
  totalGames: number;
  totalWins: number;
  totalLosses: number;
  winRate: number;
  distinctGamesPlayed: number;
}

export interface ProblemDetails {
  title?: string;
  detail?: string;
  status?: number;
  errors?: Record<string, string[]>;
  sqlErrorNumber?: number;
}
