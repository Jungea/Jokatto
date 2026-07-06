import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { buildPlayerState } from '@/lib/matchLogic';
import { JokerId } from '@/types/game';

function sb() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
}

// POST /api/match/draft — pick a joker
export async function POST(req: NextRequest) {
  const { matchId, playerId, jokerId } = await req.json();
  if (!matchId || !playerId || !jokerId) {
    return NextResponse.json({ error: 'matchId, playerId, jokerId required' }, { status: 400 });
  }

  const supabase = sb();

  const { data: match } = await supabase.from('matches').select('*').eq('id', matchId).single();
  if (!match || match.phase !== 'draft') {
    return NextResponse.json({ error: 'Not in draft phase' }, { status: 409 });
  }

  const round = match.current_round;
  const jokerMode: string = match.joker_mode ?? 'draft';

  const { data: draft } = await supabase
    .from('draft_states')
    .select('*')
    .eq('match_id', matchId)
    .eq('round', round)
    .single();

  if (!draft) return NextResponse.json({ error: 'Draft not found' }, { status: 404 });

  // 공통 모드: ranking_order[0] (1등)만 픽 가능
  const pickerIds: string[] = jokerMode === 'common'
    ? [draft.ranking_order[0]]
    : draft.ranking_order;

  const currentPicker = pickerIds[draft.draft_turn_index];
  if (currentPicker !== playerId) {
    return NextResponse.json({ error: 'Not your turn' }, { status: 409 });
  }

  if (!draft.draft_offers.includes(jokerId)) {
    return NextResponse.json({ error: 'Joker not available' }, { status: 409 });
  }

  const newPicks = { ...draft.draft_picks, [playerId]: jokerId };
  const newTurnIndex = draft.draft_turn_index + 1;
  const draftComplete = newTurnIndex >= pickerIds.length;

  await supabase
    .from('draft_states')
    .update({ draft_picks: newPicks, draft_turn_index: newTurnIndex })
    .eq('match_id', matchId)
    .eq('round', round);

  if (draftComplete) {
    const nextRound = round + 1;

    // 공통 모드: 1등이 고른 조커를 전원에게 지급
    const commonJoker: JokerId | null = jokerMode === 'common'
      ? (newPicks[draft.ranking_order[0]] as JokerId ?? null)
      : null;

    for (const pid of match.players) {
      const { data: prevState } = await supabase
        .from('player_states')
        .select('total_score, jokers, eliminated, player_name')
        .eq('match_id', matchId)
        .eq('player_id', pid)
        .eq('round', round)
        .single();

      const existingJokers = (prevState?.jokers ?? []) as JokerId[];

      let newJokers: JokerId[];
      if (jokerMode === 'common') {
        // 전원에게 동일한 공통 조커 지급
        newJokers = commonJoker ? [...existingJokers, commonJoker] : existingJokers;
      } else {
        const pickedJoker = newPicks[pid] as JokerId | null;
        newJokers = pickedJoker ? [...existingJokers, pickedJoker] : existingJokers;
      }

      const newState = buildPlayerState(matchId, pid, prevState?.player_name ?? '', nextRound, match.discard_limit, newJokers);
      newState.total_score = prevState?.total_score ?? 0;
      newState.eliminated = prevState?.eliminated ?? false;

      await supabase.from('player_states').insert(newState);
    }

    await supabase
      .from('matches')
      .update({ current_round: nextRound, phase: 'playing' })
      .eq('id', matchId);
  }

  return NextResponse.json({ ok: true, draftComplete });
}
