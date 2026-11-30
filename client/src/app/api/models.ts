export type Role = 'Admin' | 'User';
export type SessionStatus = 'InProgress' | 'Finished';

export interface User {
  userId: number;
  username: string;
  role: Role;
  playerId: number | null;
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
  playedAt: string;
  status: SessionStatus;
  finishedAt: string | null;
  notes: string | null;
  participantCount: number;
  topScore: number | null;
  winners: string | null;
}

export interface Participant {
  playerId: number;
  nickname: string;
  score: number | null;
  isWinner: boolean;
}

export interface SessionDetails extends SessionSummary {
  participants: Participant[];
}

export interface CreateSessionRequest {
  gameId: number;
  playerIds: number[];
  playedAt: string | null;
  notes: string | null;
}

export interface PlayerHistoryItem {
  sessionId: number;
  gameId: number;
  gameName: string;
  playedAt: string;
  status: SessionStatus;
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
  gameId: number | null;
  gamesPlayed: number | null;
  wins: number | null;
  winRate: number | null;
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
