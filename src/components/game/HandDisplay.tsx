'use client';

import { Card } from '@/types/game';
import { RANK_ORDER } from '@/lib/cards';
import CardComponent from './CardComponent';

interface Props {
  hand: Card[];
  selectedIds: Set<string>;
  onToggle: (id: string) => void;
  disabled?: boolean;
}

export default function HandDisplay({ hand, selectedIds, onToggle, disabled }: Props) {
  const sorted = [...hand].sort((a, b) => RANK_ORDER[b.rank] - RANK_ORDER[a.rank]);
  return (
    <div className="flex flex-wrap justify-center gap-2 py-4">
      {sorted.map(card => (
        <CardComponent
          key={card.id}
          card={card}
          selected={selectedIds.has(card.id)}
          onClick={() => onToggle(card.id)}
          disabled={disabled}
        />
      ))}
    </div>
  );
}
