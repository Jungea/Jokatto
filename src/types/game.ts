export type Suit = 'H' | 'D' | 'S' | 'C';
export type Rank = '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10' | 'J' | 'Q' | 'K' | 'A';

export interface Card {
  rank: Rank;
  suit: Suit;
  id: string; // e.g. "AH", "10S"
}

export type HandRank =
  | 'HIGH_CARD'
  | 'ONE_PAIR'
  | 'TWO_PAIR'
  | 'THREE_OF_A_KIND'
  | 'STRAIGHT'
  | 'FLUSH'
  | 'FULL_HOUSE'
  | 'FOUR_OF_A_KIND'
  | 'STRAIGHT_FLUSH';

export interface HandResult {
  rank: HandRank;
  baseChips: number;
  baseMult: number;
  cardChips: number;
  finalScore: number;
  label: string;
}

export type JokerId =
  | 'j01' | 'j02' | 'j03' | 'j04' | 'j05'
  | 'j06' | 'j07' | 'j08' | 'j09' | 'j10'
  | 'j11' | 'j12' | 'j13' | 'j14' | 'j15'
  | 'j16' | 'j17' | 'j18' | 'j19' | 'j20' | 'j21';

export interface JokerDef {
  id: JokerId;
  name: string;
  description: string;
}

export type EliminationMode = 'none' | 'targetScore';
export type JokerMode = 'draft' | 'common';

export interface Match {
  matchId: string;
  hostId: string;
  totalRounds: number;
  currentRound: number;
  eliminationMode: EliminationMode;
  jokerMode: JokerMode;
  roundTargetScores: number[];
  discardLimit: number;
  jokerPool: JokerId[];
  players: string[];
  phase: 'lobby' | 'playing' | 'draft' | 'finished';
}

export interface PlayerRoundState {
  playerId: string;
  playerName: string;
  deck: string[];
  hand: string[];
  discardsLeft: number;
  hasPlayed: boolean;
  playedAt: number | null;
  roundScore: number;
  roundHand: string | null;
  totalScore: number;
  jokers: JokerId[];
  eliminated: boolean;
}

export interface DraftState {
  round: number;
  rankingOrder: string[];
  draftOffers: JokerId[];
  draftTurnIndex: number;
  draftPicks: Record<string, JokerId | null>;
}

export type Difficulty = 'easy' | 'normal' | 'hard';

export interface SingleGameState {
  difficulty: Difficulty;
  targetScore: number;
  deck: Card[];
  hand: Card[];
  discardsLeft: number;
  hasPlayed: boolean;
  score: number;
  phase: 'playing' | 'clear' | 'gameover';
}
