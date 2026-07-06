'use client';

import { useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { SingleGameState, Difficulty } from '@/types/game';
import { createSingleGame, discard, playHand } from '@/lib/singleGame';
import { calcScoreWithDiscards } from '@/lib/handEvaluator';
import HandDisplay from '@/components/game/HandDisplay';
import ScorePreview from '@/components/game/ScorePreview';

const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  easy: '쉬움 (300점)',
  normal: '보통 (600점)',
  hard: '어려움 (1200점)',
};

export default function SinglePage() {
  const router = useRouter();
  const [game, setGame] = useState<SingleGameState | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [lastResult, setLastResult] = useState<ReturnType<typeof calcScoreWithDiscards> | null>(null);
  const [history, setHistory] = useState<{ score: number; cleared: boolean }[]>([]);

  function startGame(difficulty: Difficulty) {
    setGame(createSingleGame(difficulty));
    setSelected(new Set());
    setLastResult(null);
  }

  function toggleCard(id: string) {
    if (!game || game.hasPlayed) return;
    setSelected(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function handleDiscard() {
    if (!game || selected.size === 0) return;
    setGame(discard(game, [...selected]));
    setSelected(new Set());
  }

  function handlePlay() {
    if (!game || selected.size === 0) return;
    const discardsUsed = 3 - game.discardsLeft;
    const playedCards = [...selected].map(id => game.hand.find(c => c.id === id)!);
    const result = calcScoreWithDiscards(playedCards, [], discardsUsed);
    setLastResult(result);
    const next = playHand(game, [...selected]);
    setGame(next as SingleGameState);
    setSelected(new Set());
    setHistory(h => [...h, { score: result.finalScore, cleared: result.finalScore >= game.targetScore }]);
  }

  const selectedCards = useMemo(
    () => (game ? game.hand.filter(c => selected.has(c.id)) : []),
    [game, selected]
  );

  const discardsUsed = game ? 3 - game.discardsLeft : 0;

  if (!game) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-green-900 to-emerald-950 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl p-8 max-w-sm w-full shadow-2xl text-center">
          <h1 className="text-3xl font-bold text-gray-800 mb-2">🃏 포커</h1>
          <p className="text-gray-500 mb-6">난이도를 선택하세요</p>
          <div className="flex flex-col gap-3">
            {(['easy', 'normal', 'hard'] as Difficulty[]).map(d => (
              <button
                key={d}
                onClick={() => startGame(d)}
                className={[
                  'py-3 px-6 rounded-xl font-bold text-white transition-transform active:scale-95',
                  d === 'easy' ? 'bg-green-500 hover:bg-green-600' :
                  d === 'normal' ? 'bg-yellow-500 hover:bg-yellow-600' :
                  'bg-red-500 hover:bg-red-600',
                ].join(' ')}
              >
                {DIFFICULTY_LABELS[d]}
              </button>
            ))}
          </div>
          <button
            onClick={() => router.push('/')}
            className="mt-4 text-sm text-gray-400 hover:text-gray-600"
          >
            ← 메인으로
          </button>
        </div>
      </div>
    );
  }

  const progressPct = Math.min(100, (game.score / game.targetScore) * 100);

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-900 to-emerald-950 flex flex-col items-center p-3 gap-3">
      {/* Header */}
      <div className="w-full max-w-lg bg-white/10 rounded-xl p-3 text-white">
        <div className="flex justify-between items-center mb-2">
          <span className="text-sm opacity-80">목표 점수</span>
          <div className="flex items-center gap-3">
            <span className="font-bold text-yellow-300">{game.targetScore.toLocaleString()} pts</span>
            <button onClick={() => router.push('/')} className="text-xs text-white/50 hover:text-white/80">나가기</button>
          </div>
        </div>
        <div className="w-full bg-white/20 rounded-full h-2">
          <div
            className="bg-yellow-400 h-2 rounded-full transition-all duration-500"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        <div className="flex justify-between mt-2 text-sm">
          <span>버리기 남은 횟수: <strong>{game.discardsLeft}</strong></span>
          <span className="font-bold">{game.score.toLocaleString()} pts</span>
        </div>
        {history.length > 0 && (
          <div className="mt-2 pt-2 border-t border-white/20 flex gap-1.5 flex-wrap">
            {history.map((h, i) => (
              <span key={i} className={`text-xs px-2 py-0.5 rounded-full font-mono ${h.cleared ? 'bg-green-500/40 text-green-200' : 'bg-red-500/40 text-red-200'}`}>
                {h.score.toLocaleString()}
              </span>
            ))}
            <span className="text-xs text-white/50 self-center">
              합계 {history.reduce((s, h) => s + h.score, 0).toLocaleString()}
            </span>
          </div>
        )}
      </div>

      {/* Result overlay */}
      {game.phase !== 'playing' && (
        <div className={[
          'w-full max-w-lg rounded-xl p-4 text-center text-white font-bold',
          game.phase === 'clear' ? 'bg-green-500' : 'bg-red-500',
        ].join(' ')}>
          <div className="text-3xl mb-1">{game.phase === 'clear' ? '🎉 클리어!' : '💀 게임 오버'}</div>
          {lastResult && (
            <div className="text-sm opacity-90">
              {lastResult.label} — {lastResult.finalScore.toLocaleString()}pts
            </div>
          )}
          <div className="flex gap-2 justify-center mt-3">
            <button
              onClick={() => startGame(game.difficulty)}
              className="bg-white text-gray-800 px-4 py-2 rounded-lg font-bold"
            >
              다시하기
            </button>
            <button
              onClick={() => { setGame(null); setLastResult(null); }}
              className="bg-white/30 px-4 py-2 rounded-lg font-bold"
            >
              난이도 선택
            </button>
          </div>
        </div>
      )}

      {/* Score preview */}
      <div className="w-full max-w-lg bg-white rounded-xl p-3">
        <ScorePreview
          selectedCards={selectedCards}
          jokers={[]}
          discardsUsed={discardsUsed}
        />
      </div>

      {/* Hand */}
      <div className="w-full max-w-lg bg-white/10 rounded-xl">
        <HandDisplay
          hand={game.hand}
          selectedIds={selected}
          onToggle={toggleCard}
          disabled={game.hasPlayed}
        />
      </div>

      {/* Action buttons */}
      {!game.hasPlayed && (
        <div className="flex gap-3 w-full max-w-lg">
          <button
            onClick={handleDiscard}
            disabled={selected.size === 0 || game.discardsLeft <= 0}
            className="flex-1 py-3 rounded-xl bg-gray-600 text-white font-bold disabled:opacity-40 active:scale-95 transition-transform"
          >
            버리기 ({game.discardsLeft}회)
          </button>
          <button
            onClick={handlePlay}
            disabled={selected.size === 0}
            className="flex-1 py-3 rounded-xl bg-yellow-500 text-white font-bold disabled:opacity-40 active:scale-95 transition-transform shadow-lg"
          >
            플레이 ▶
          </button>
        </div>
      )}
    </div>
  );
}
