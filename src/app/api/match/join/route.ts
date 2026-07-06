import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { buildPlayerState } from '@/lib/matchLogic';

function serverSupabase() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
  );
}

// POST /api/match/join
export async function POST(req: NextRequest) {
  const { matchId, playerId, playerName } = await req.json();
  if (!matchId || !playerId || !playerName) {
    return NextResponse.json({ error: 'matchId, playerId, playerName required' }, { status: 400 });
  }

  const sb = serverSupabase();

  // Get match
  const { data: match, error: mErr } = await sb.from('matches').select('*').eq('id', matchId).single();
  if (mErr || !match) return NextResponse.json({ error: 'Match not found' }, { status: 404 });
  if (match.phase !== 'lobby') return NextResponse.json({ error: 'Match already started' }, { status: 409 });

  // Check if already in match
  if (match.players.includes(playerId)) {
    return NextResponse.json({ matchId });
  }

  // Add player to match
  const newPlayers = [...match.players, playerId];
  await sb.from('matches').update({ players: newPlayers }).eq('id', matchId);

  // Create player state for round 1
  const ps = buildPlayerState(matchId, playerId, playerName, 1, match.discard_limit, []);
  await sb.from('player_states').insert(ps);

  return NextResponse.json({ matchId });
}
