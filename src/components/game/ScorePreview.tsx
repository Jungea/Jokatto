'use client';

import { Card, JokerId } from '@/types/game';
import { calcScoreWithDiscards } from '@/lib/handEvaluator';

interface Props {
  selectedCards: Card[];
  jokers: JokerId[];
  discardsUsed: number;
}

export default function ScorePreview({ selectedCards, jokers, discardsUsed }: Props) {
  const result = selectedCards.length > 0
    ? calcScoreWithDiscards(selectedCards, jokers, discardsUsed)
    : null;

  return (
    <div className="h-20 flex flex-col items-center justify-center gap-1">
      {result ? (
        <>
          <div className="text-lg font-bold text-purple-700">{result.label}</div>
          <div className="flex items-center gap-2 text-sm text-gray-600">
            <span className="bg-blue-100 text-blue-800 px-2 py-0.5 rounded font-mono">
              Chips {result.baseChips} + {result.cardChips}
            </span>
            <span className="text-gray-400">×</span>
            <span className="bg-red-100 text-red-800 px-2 py-0.5 rounded font-mono">
              Mult {result.baseMult}
            </span>
          </div>
          <div className="text-2xl font-bold text-yellow-600">
            {result.finalScore.toLocaleString()} pts
          </div>
        </>
      ) : (
        <div className="text-gray-400 text-sm">카드를 선택하면 예상 점수가 표시됩니다</div>
      )}
    </div>
  );
}
