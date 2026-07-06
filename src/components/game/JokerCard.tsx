'use client';

import { useState } from 'react';
import { JokerId } from '@/types/game';
import { JOKER_DEFS } from '@/lib/jokers';

const JOKER_COLORS: Record<string, string> = {
  j01: 'from-pink-400 to-rose-500',
  j02: 'from-orange-400 to-red-500',
  j03: 'from-violet-400 to-purple-500',
  j04: 'from-blue-400 to-indigo-500',
  j05: 'from-yellow-400 to-amber-500',
  j06: 'from-red-400 to-pink-500',
  j07: 'from-cyan-400 to-blue-500',
  j08: 'from-slate-500 to-gray-700',
  j09: 'from-green-400 to-emerald-600',
  j10: 'from-gray-400 to-slate-600',
  j11: 'from-yellow-300 to-amber-400',
  j12: 'from-amber-400 to-orange-500',
  j13: 'from-lime-400 to-green-500',
  j14: 'from-teal-400 to-cyan-500',
  j15: 'from-orange-500 to-red-600',
  j16: 'from-sky-400 to-blue-500',
  j17: 'from-red-600 to-rose-700',
  j18: 'from-red-400 to-rose-400',
  j19: 'from-gray-600 to-slate-700',
  j20: 'from-rose-400 to-red-500',
  j21: 'from-zinc-600 to-gray-800',
};

const JOKER_EMOJI: Record<string, string> = {
  j01: '🃏', j02: '🎯', j03: '♠️', j04: '🎲',
  j05: '🏠', j06: '♥️', j07: '♦️', j08: '⚔️',
  j09: '🍀', j10: '🎭', j11: '👑', j12: '🅰️',
  j13: '🔢', j14: '💰', j15: '🚀', j16: '✂️',
  j17: '🎰', j18: '❤️', j19: '🖤', j20: '🔴', j21: '⚫',
};

interface Props {
  jokerId: JokerId;
  compact?: boolean;
  onClick?: () => void;
  selected?: boolean;
}

export default function JokerCard({ jokerId, compact, onClick, selected }: Props) {
  const [showInfo, setShowInfo] = useState(false);
  const def = JOKER_DEFS[jokerId];
  const gradient = JOKER_COLORS[jokerId] ?? 'from-gray-400 to-gray-600';

  if (compact) {
    return (
      <>
        <button
          onClick={() => setShowInfo(true)}
          className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-semibold text-white bg-gradient-to-r ${gradient}`}
        >
          <span>{JOKER_EMOJI[jokerId]}</span>
          <span>{def.name}</span>
        </button>

        {showInfo && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
            onClick={() => setShowInfo(false)}
          >
            <div
              className={`flex flex-col items-center gap-2 rounded-2xl p-5 text-white bg-gradient-to-br ${gradient} shadow-2xl max-w-xs w-full`}
              onClick={e => e.stopPropagation()}
            >
              <div className="text-5xl">{JOKER_EMOJI[jokerId]}</div>
              <div className="text-lg font-bold">{def.name}</div>
              <div className="text-sm text-center opacity-90">{def.description}</div>
              <button
                onClick={() => setShowInfo(false)}
                className="mt-2 px-4 py-1.5 bg-white/20 rounded-full text-sm"
              >
                닫기
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return (
    <button
      onClick={onClick}
      className={[
        `relative flex flex-col items-center justify-center gap-1 rounded-xl p-3 text-white bg-gradient-to-br ${gradient}`,
        'w-24 h-32 shadow-md transition-all duration-150',
        onClick ? 'cursor-pointer hover:scale-105' : 'cursor-default',
        selected ? 'ring-4 ring-yellow-400 scale-105' : '',
      ].join(' ')}
    >
      <div className="text-3xl">{JOKER_EMOJI[jokerId]}</div>
      <div className="text-xs font-bold text-center leading-tight">{def.name}</div>
      <div className="text-[10px] text-center opacity-90 leading-tight">{def.description}</div>
    </button>
  );
}
