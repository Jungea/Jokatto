'use client';

import { Card } from '@/types/game';
import { SUIT_SYMBOLS, SUIT_COLORS } from '@/lib/cards';

interface Props {
  card: Card;
  selected?: boolean;
  onClick?: () => void;
  disabled?: boolean;
  small?: boolean;
}

export default function CardComponent({ card, selected, onClick, disabled, small }: Props) {
  const isRed = SUIT_COLORS[card.suit] === 'red';

  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={[
        'relative flex flex-col justify-between rounded-lg border-2 font-bold select-none transition-all duration-150',
        small ? 'w-10 h-14 text-xs p-0.5' : 'w-14 h-20 text-sm p-1',
        isRed ? 'text-red-500' : 'text-gray-900',
        selected
          ? 'border-yellow-400 bg-yellow-50 -translate-y-3 shadow-lg shadow-yellow-200'
          : 'border-gray-300 bg-white hover:border-gray-400',
        disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer',
      ].join(' ')}
    >
      <div className="leading-none">{card.rank}</div>
      <div className={`text-center ${small ? 'text-base' : 'text-xl'} leading-none`}>
        {SUIT_SYMBOLS[card.suit]}
      </div>
      <div className="leading-none self-end rotate-180">{card.rank}</div>
    </button>
  );
}
