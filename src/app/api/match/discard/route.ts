import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { applyDiscard } from '@/lib/matchLogic';

function sb() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
}

export async function POST(req: NextRequest) {
  const { matchId, playerId, cardIds } = await req.json();
  if (!matchId || !playerId || !cardIds) {
    return NextResponse.json({ error: 'matchId, playerId, cardIds required' }, { status: 400 });
  }

  const supabase = sb();

  // Get match for current round
  const { data: match } = await supabase.from('matches').select('current_round').eq('id', matchId).single();
  if (!match) return NextResponse.json({ error: 'Match not found' }, { status: 404 });

  const { data: state } = await supabase
    .from('player_states')
    .select('*')
    .eq('match_id', matchId)
    .eq('player_id', playerId)
    .eq('round', match.current_round)
    .single();

  if (!state) return NextResponse.json({ error: 'Player state not found' }, { status: 404 });
  if (state.has_played) return NextResponse.json({ error: 'Already played' }, { status: 409 });

  try {
    const updates = applyDiscard(state, cardIds);
    await supabase
      .from('player_states')
      .update(updates)
      .eq('match_id', matchId)
      .eq('player_id', playerId)
      .eq('round', match.current_round);
    return NextResponse.json({ ok: true });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : 'Unknown error';
    return NextResponse.json({ error: msg }, { status: 409 });
  }
}
