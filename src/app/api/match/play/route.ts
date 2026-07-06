import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { applyPlay, buildDraftState } from '@/lib/matchLogic';
import { JokerId } from '@/types/game';

function sb() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
}

export async function POST(req: NextRequest) {
  const { matchId, playerId, cardIds } = await req.json();
  if (!matchId || !playerId || !cardIds) {
    return NextResponse.json({ error: 'matchId, playerId, cardIds required' }, { status: 400 });
  }

  const supabase = sb();

  const { data: match } = await supabase.from('matches').select('*').eq('id', matchId).single();
  if (!match) return NextResponse.json({ error: 'Match not found' }, { status: 404 });
  if (match.phase !== 'playing') return NextResponse.json({ error: 'Match not in playing phase' }, { status: 409 });

  const round = match.current_round;
  const { data: state } = await supabase
    .from('player_states')
    .select('*')
    .eq('match_id', matchId)
    .eq('player_id', playerId)
    .eq('round', round)
    .single();

  if (!state) return NextResponse.json({ error: 'Player state not found' }, { status: 404 });
  if (state.has_played) return NextResponse.json({ error: 'Already played' }, { status: 409 });

  const targetScore = match.round_target_scores[round - 1] ?? 0;
  const updates = applyPlay(state, cardIds, match.discard_limit, targetScore, match.elimination_mode);

  await supabase
    .from('player_states')
    .update({
      has_played: updates.has_played,
      played_at: updates.played_at,
      round_score: updates.round_score,
      round_hand: updates.round_hand,
      total_score: updates.total_score,
      eliminated: updates.eliminated,
    })
    .eq('match_id', matchId)
    .eq('player_id', playerId)
    .eq('round', round);

  // Check if all players have played
  const { data: allStates } = await supabase
    .from('player_states')
    .select('player_id, has_played, round_score, played_at')
    .eq('match_id', matchId)
    .eq('round', round);

  const allPlayed = allStates?.every(s => s.has_played) ?? false;

  if (allPlayed) {
    const { data: allPlayerStates } = await supabase
      .from('player_states')
      .select('jokers')
      .eq('match_id', matchId)
      .eq('round', round);

    const takenJokers = (allPlayerStates ?? []).flatMap(s => s.jokers as JokerId[]);

    if (round < match.total_rounds) {
      const draft = buildDraftState(
        matchId,
        round,
        allStates ?? [],
        match.joker_pool as JokerId[],
        takenJokers,
        match.joker_mode ?? 'draft',
      );
      await supabase.from('draft_states').insert(draft);
      await supabase.from('matches').update({ phase: 'draft' }).eq('id', matchId);
    } else {
      await supabase.from('matches').update({ phase: 'finished' }).eq('id', matchId);
    }
  }

  return NextResponse.json({ result: updates.result });
}
