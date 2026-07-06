import { Card, HandRank, HandResult, JokerId } from '@/types/game';
import { RANK_VALUES, RANK_ORDER } from './cards';

interface HandDef {
  rank: HandRank;
  label: string;
  baseChips: number;
  baseMult: number;
  minCards: number;
}

const HAND_DEFS: Record<HandRank, HandDef> = {
  HIGH_CARD:        { rank: 'HIGH_CARD',        label: '하이카드',       baseChips: 5,   baseMult: 1, minCards: 1 },
  ONE_PAIR:         { rank: 'ONE_PAIR',          label: '원페어',         baseChips: 10,  baseMult: 2, minCards: 2 },
  TWO_PAIR:         { rank: 'TWO_PAIR',          label: '투페어',         baseChips: 20,  baseMult: 2, minCards: 4 },
  THREE_OF_A_KIND:  { rank: 'THREE_OF_A_KIND',   label: '트리플',         baseChips: 30,  baseMult: 3, minCards: 3 },
  STRAIGHT:         { rank: 'STRAIGHT',          label: '스트레이트',     baseChips: 30,  baseMult: 4, minCards: 5 },
  FLUSH:            { rank: 'FLUSH',             label: '플러시',         baseChips: 35,  baseMult: 4, minCards: 5 },
  FULL_HOUSE:       { rank: 'FULL_HOUSE',        label: '풀하우스',       baseChips: 40,  baseMult: 4, minCards: 5 },
  FOUR_OF_A_KIND:   { rank: 'FOUR_OF_A_KIND',    label: '포카드',         baseChips: 60,  baseMult: 7, minCards: 4 },
  STRAIGHT_FLUSH:   { rank: 'STRAIGHT_FLUSH',    label: '스트레이트플러시', baseChips: 100, baseMult: 8, minCards: 5 },
};

// Joker-aware suit equality check
function isSameSuit(a: Card, b: Card, jokers: JokerId[]): boolean {
  if (a.suit === b.suit) return true;
  if (jokers.includes('j18')) {
    if ((a.suit === 'H' || a.suit === 'D') && (b.suit === 'H' || b.suit === 'D')) return true;
  }
  if (jokers.includes('j19')) {
    if ((a.suit === 'S' || a.suit === 'C') && (b.suit === 'S' || b.suit === 'C')) return true;
  }
  return false;
}

function isFlush(cards: Card[], jokers: JokerId[]): boolean {
  if (cards.length < 5) return false;
  return cards.every(c => isSameSuit(c, cards[0], jokers));
}

function isStraight(cards: Card[]): boolean {
  if (cards.length < 5) return false;
  const vals = cards.map(c => RANK_ORDER[c.rank]).sort((a, b) => a - b);
  // normal straight
  let normal = true;
  for (let i = 1; i < vals.length; i++) {
    if (vals[i] !== vals[i - 1] + 1) { normal = false; break; }
  }
  if (normal) return true;
  // A-2-3-4-5 wheel
  if (vals.join(',') === '2,3,4,5,14') return true;
  return false;
}

function getRankCounts(cards: Card[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const c of cards) {
    map.set(c.rank, (map.get(c.rank) ?? 0) + 1);
  }
  return map;
}

export function evaluateHand(cards: Card[], jokers: JokerId[] = []): HandRank {
  const n = cards.length;
  if (n === 0) return 'HIGH_CARD';

  const counts = getRankCounts(cards);
  const countVals = [...counts.values()].sort((a, b) => b - a);
  const flush = isFlush(cards, jokers);
  const straight = isStraight(cards);

  if (n >= 5 && flush && straight) return 'STRAIGHT_FLUSH';
  if (countVals[0] === 4) return 'FOUR_OF_A_KIND';
  if (countVals[0] === 3 && countVals[1] === 2) return 'FULL_HOUSE';
  if (n >= 5 && flush) return 'FLUSH';
  if (n >= 5 && straight) return 'STRAIGHT';
  if (countVals[0] === 3) return 'THREE_OF_A_KIND';
  if (countVals[0] === 2 && countVals[1] === 2) return 'TWO_PAIR';
  if (countVals[0] === 2) return 'ONE_PAIR';
  return 'HIGH_CARD';
}

function applyJokerChips(jid: JokerId, cards: Card[], handRank: HandRank, _jokers: JokerId[]): number {
  switch (jid) {
    case 'j06': return cards.filter(c => c.suit === 'H').length * 5;
    case 'j07': return cards.filter(c => c.suit === 'D').length * 5;
    case 'j11': return cards.filter(c => ['J', 'Q', 'K'].includes(c.rank)).length * 10;
    case 'j13': return cards.every(c => ['2','3','4','5','6'].includes(c.rank)) ? 30 : 0;
    case 'j15': return 0; // handled separately (needs discard count)
    default: return 0;
  }
}

function jokerMultEffect(jid: JokerId, cards: Card[], handRank: HandRank, jokers: JokerId[]): { type: 'add' | 'multiply'; value: number } {
  const noop = { type: 'multiply' as const, value: 1 };
  switch (jid) {
    case 'j01': {
      const higherPairs: HandRank[] = ['ONE_PAIR','TWO_PAIR','THREE_OF_A_KIND','STRAIGHT','FLUSH','FULL_HOUSE','FOUR_OF_A_KIND','STRAIGHT_FLUSH'];
      return higherPairs.includes(handRank) ? { type: 'add', value: 3 } : noop;
    }
    case 'j02': {
      const higherTriple: HandRank[] = ['THREE_OF_A_KIND','STRAIGHT','FLUSH','FULL_HOUSE','FOUR_OF_A_KIND','STRAIGHT_FLUSH'];
      return higherTriple.includes(handRank) ? { type: 'multiply', value: 1.5 } : noop;
    }
    case 'j03': return handRank === 'FLUSH' || handRank === 'STRAIGHT_FLUSH' ? { type: 'add', value: 8 } : noop;
    case 'j04': return handRank === 'STRAIGHT' || handRank === 'STRAIGHT_FLUSH' ? { type: 'add', value: 8 } : noop;
    case 'j05': return handRank === 'FULL_HOUSE' ? { type: 'multiply', value: 2 } : noop;
    case 'j08': return { type: 'add', value: cards.filter(c => c.suit === 'S').length };
    case 'j09': return { type: 'add', value: cards.filter(c => c.suit === 'C').length };
    case 'j10': {
      const allSame = cards.every(c => isSameSuit(c, cards[0], jokers));
      return allSame ? { type: 'multiply', value: 2 } : noop;
    }
    case 'j12': return { type: 'add', value: cards.filter(c => c.rank === 'A').length * 2 };
    case 'j14': return noop; // needs discard count from outside
    case 'j16': {
      return cards.length <= 2 ? { type: 'add', value: 5 } : noop;
    }
    case 'j17': {
      const fiveCardHands: HandRank[] = ['STRAIGHT','FLUSH','FULL_HOUSE','STRAIGHT_FLUSH'];
      return fiveCardHands.includes(handRank) ? { type: 'multiply', value: 3 } : noop;
    }
    case 'j20': {
      const allRed = cards.every(c => c.suit === 'H' || c.suit === 'D');
      return allRed ? { type: 'multiply', value: 2 } : noop;
    }
    case 'j21': {
      const allBlack = cards.every(c => c.suit === 'S' || c.suit === 'C');
      return allBlack ? { type: 'multiply', value: 2 } : noop;
    }
    default: return noop;
  }
}

// Export for use with discard-dependent jokers
export function calcScoreWithDiscards(
  cards: Card[],
  jokers: JokerId[],
  discardsUsed: number,
): HandResult {
  const handRank = evaluateHand(cards, jokers);
  const def = HAND_DEFS[handRank];
  const cardChips = cards.reduce((sum, c) => sum + RANK_VALUES[c.rank], 0);

  let chips = def.baseChips + cardChips;
  for (const jid of jokers) {
    chips += applyJokerChips(jid, cards, handRank, jokers);
  }
  // j15: +20 chips if 2+ discards used
  if (jokers.includes('j15') && discardsUsed >= 2) chips += 20;

  let mult = def.baseMult;
  let additiveMult = 0;
  const multiplicativeFactors: number[] = [];

  for (const jid of jokers) {
    if (jid === 'j14') {
      // 0 discards used → ×1.5
      if (discardsUsed === 0) multiplicativeFactors.push(1.5);
      continue;
    }
    if (jid === 'j15') continue; // chips only, handled above
    const res = jokerMultEffect(jid, cards, handRank, jokers);
    if (res.type === 'add') additiveMult += res.value;
    else if (res.value !== 1) multiplicativeFactors.push(res.value);
  }

  mult += additiveMult;
  for (const f of multiplicativeFactors) {
    mult *= f;
  }

  const finalScore = Math.floor(chips * mult);
  return { rank: handRank, baseChips: def.baseChips, baseMult: def.baseMult, cardChips, finalScore, label: def.label };
}

export { HAND_DEFS };
