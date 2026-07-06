import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

function sb() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
}

export async function POST(req: NextRequest) {
  const { matchId, playerId } = await req.json();
  if (!matchId || !playerId) {
    return NextResponse.json({ error: 'matchId, playerId required' }, { status: 400 });
  }

  const supabase = sb();

  const { data: match } = await supabase.from('matches').select('*').eq('id', matchId).single();
  if (!match) return NextResponse.json({ ok: true });

  // 로비에서만 참가자 제거 (게임 중엔 그냥 나가기만)
  if (match.phase === 'lobby') {
    const newPlayers = match.players.filter((p: string) => p !== playerId);

    if (newPlayers.length === 0 || match.host_id === playerId) {
      // 방장이 나가거나 아무도 없으면 방 삭제
      await supabase.from('matches').delete().eq('id', matchId);
    } else {
      await supabase.from('matches').update({ players: newPlayers }).eq('id', matchId);
      await supabase.from('player_states')
        .delete()
        .eq('match_id', matchId)
        .eq('player_id', playerId)
        .eq('round', match.current_round);
    }
  }

  return NextResponse.json({ ok: true });
}
