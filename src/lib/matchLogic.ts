import { JokerId, EliminationMode, JokerMode } from '@/types/game';
import { makeDeck, shuffle } from './cards';
import { makeJokerPool } from './jokers';
import { calcScoreWithDiscards } from './handEvaluator';
import { cardFromId } from './cards';

const HAND_SIZE = 8;

function makeMatchId(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let id = '';
  for (let i = 0; i < 6; i++) id += chars[Math.floor(Math.random() * chars.length)];
  return id;
}

function makeRoundTargets(totalRounds: number, mode: EliminationMode): number[] {
  if (mode === 'none') return Array(totalRounds).fill(0);
  const base = [300, 500, 800, 1200, 1800, 2400, 3200];
  return Array.from({ length: totalRounds }, (_, i) => base[Math.min(i, base.length - 1)]);
}

export function buildNewMatch(params: {
  hostId: string;
  hostName: string;
  totalRounds: number;
  eliminationMode: EliminationMode;
  jokerMode: JokerMode;
  discardLimit: number;
}) {
  const matchId = makeMatchId();
  const jokerPool = makeJokerPool();
  const roundTargetScores = makeRoundTargets(params.totalRounds, params.eliminationMode);

  const match = {
    id: matchId,
    host_id: params.hostId,
    total_rounds: params.totalRounds,
    current_round: 1,
    elimination_mode: params.eliminationMode,
    joker_mode: params.jokerMode,
    round_target_scores: roundTargetScores,
    discard_limit: params.discardLimit,
    joker_pool: jokerPool,
    players: [params.hostId],
    phase: 'lobby',
  };

  const playerState = buildPlayerState(matchId, params.hostId, params.hostName, 1, params.discardLimit, []);

  return { match, playerState };
}

export function buildPlayerState(
  matchId: string,
  playerId: string,
  playerName: string,
  round: number,
  discardLimit: number,
  jokers: JokerId[],
) {
  const deck = shuffle(makeDeck());
  const hand = deck.slice(0, HAND_SIZE).map(c => c.id);
  const remaining = deck.slice(HAND_SIZE).map(c => c.id);

  return {
    match_id: matchId,
    player_id: playerId,
    player_name: playerName,
    round,
    deck: remaining,
    hand,
    discards_left: discardLimit,
    has_played: false,
    played_at: null,
    round_score: 0,
    round_hand: null as string | null,
    total_score: 0,
    jokers,
    eliminated: false,
  };
}

export function applyDiscard(
  state: { hand: string[]; deck: string[]; discards_left: number },
  cardIds: string[],
) {
  if (state.discards_left <= 0) throw new Error('버리기 횟수를 모두 사용했습니다');
  const newHand = state.hand.filter(id => !cardIds.includes(id));
  const needed = HAND_SIZE - newHand.length;
  const drawn = state.deck.slice(0, needed);
  const remaining = state.deck.slice(needed);
  return {
    hand: [...newHand, ...drawn],
    deck: remaining,
    discards_left: state.discards_left - 1,
  };
}

export function applyPlay(
  state: {
    hand: string[];
    discards_left: number;
    total_score: number;
    jokers: string[];
  },
  selectedIds: string[],
  discardLimit: number,
  targetScore: number,
  eliminationMode: EliminationMode,
) {
  const cards = selectedIds.map(id => cardFromId(id));
  const discardsUsed = discardLimit - state.discards_left;
  const result = calcScoreWithDiscards(cards, state.jokers as JokerId[], discardsUsed);

  let eliminated = false;
  if (eliminationMode === 'targetScore' && result.finalScore < targetScore) {
    eliminated = true;
  }

  return {
    has_played: true,
    played_at: Date.now(),
    round_score: result.finalScore,
    round_hand: result.label,
    total_score: state.total_score + result.finalScore,
    eliminated,
    result,
  };
}

export function buildDraftState(
  matchId: string,
  round: number,
  playerStates: Array<{ player_id: string; round_score: number; played_at: number | null }>,
  jokerPool: JokerId[],
  alreadyTakenJokers: JokerId[],
  jokerMode: JokerMode,
) {
  const sorted = [...playerStates].sort((a, b) => {
    if (b.round_score !== a.round_score) return b.round_score - a.round_score;
    return (a.played_at ?? Infinity) - (b.played_at ?? Infinity);
  });

  const rankingOrder = sorted.map(p => p.player_id);
  const available = jokerPool.filter(j => !alreadyTakenJokers.includes(j));

  // 공통 모드: 1등만 픽하므로 후보 3장만 노출 (draft 모드는 인원수만큼)
  const offerCount = jokerMode === 'common' ? Math.min(3, available.length) : playerStates.length;
  const draftOffers = available.slice(0, offerCount);

  const draftPicks: Record<string, null> = {};
  // 공통 모드: 1등(첫 번째)만 픽
  const pickers = jokerMode === 'common' ? [rankingOrder[0]] : rankingOrder;
  for (const p of pickers) draftPicks[p] = null;

  return {
    match_id: matchId,
    round,
    ranking_order: rankingOrder,
    draft_offers: draftOffers,
    draft_turn_index: 0,
    draft_picks: draftPicks,
    joker_mode: jokerMode,
  };
}
