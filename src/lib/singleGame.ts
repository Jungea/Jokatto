import { Card, Difficulty, SingleGameState } from '@/types/game';
import { makeDeck, shuffle, cardFromId } from './cards';
import { calcScoreWithDiscards } from './handEvaluator';

const DIFFICULTY_TARGETS: Record<Difficulty, number> = {
  easy: 300,
  normal: 600,
  hard: 1200,
};

const DISCARD_LIMIT = 3;
const HAND_SIZE = 8;

export function createSingleGame(difficulty: Difficulty): SingleGameState {
  const deck = shuffle(makeDeck());
  const hand = deck.slice(0, HAND_SIZE);
  const remaining = deck.slice(HAND_SIZE);
  return {
    difficulty,
    targetScore: DIFFICULTY_TARGETS[difficulty],
    deck: remaining,
    hand,
    discardsLeft: DISCARD_LIMIT,
    hasPlayed: false,
    score: 0,
    phase: 'playing',
  };
}

export function discard(state: SingleGameState, cardIds: string[]): SingleGameState {
  if (state.discardsLeft <= 0 || state.hasPlayed || state.phase !== 'playing') return state;
  if (cardIds.length === 0) return state;

  const newHand = state.hand.filter(c => !cardIds.includes(c.id));
  const needed = HAND_SIZE - newHand.length;
  const drawn = state.deck.slice(0, needed);
  const remaining = state.deck.slice(needed);

  return {
    ...state,
    hand: [...newHand, ...drawn],
    deck: remaining,
    discardsLeft: state.discardsLeft - 1,
  };
}

export function playHand(
  state: SingleGameState,
  selectedIds: string[],
): SingleGameState & { result?: ReturnType<typeof calcScoreWithDiscards> } {
  if (state.hasPlayed || state.phase !== 'playing') return state;
  if (selectedIds.length === 0) return state;

  const playedCards = selectedIds.map(id => {
    const found = state.hand.find(c => c.id === id);
    return found ?? cardFromId(id);
  });

  const discardsUsed = DISCARD_LIMIT - state.discardsLeft;
  const result = calcScoreWithDiscards(playedCards, [], discardsUsed);
  const phase = result.finalScore >= state.targetScore ? 'clear' : 'gameover';

  return {
    ...state,
    hasPlayed: true,
    score: result.finalScore,
    phase,
    result,
  };
}
