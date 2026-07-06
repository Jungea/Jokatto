import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { buildNewMatch } from '@/lib/matchLogic';
import { EliminationMode, JokerMode } from '@/types/game';

function serverSupabase() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
  );
}

// POST /api/match — create match
export async function POST(req: NextRequest) {
  const body = await req.json();
  const {
    hostId,
    hostName,
    totalRounds = 5,
    eliminationMode = 'none',
    jokerMode = 'draft',
    discardLimit = 3,
  }: {
    hostId: string;
    hostName: string;
    totalRounds: number;
    eliminationMode: EliminationMode;
    jokerMode: JokerMode;
    discardLimit: number;
  } = body;

  if (!hostId || !hostName) {
    return NextResponse.json({ error: 'hostId and hostName required' }, { status: 400 });
  }

  const sb = serverSupabase();
  const { match, playerState } = buildNewMatch({ hostId, hostName, totalRounds, eliminationMode, jokerMode, discardLimit });

  const { error: matchError } = await sb.from('matches').insert(match);
  if (matchError) return NextResponse.json({ error: matchError.message }, { status: 500 });

  const { error: psError } = await sb.from('player_states').insert(playerState);
  if (psError) return NextResponse.json({ error: psError.message }, { status: 500 });

  return NextResponse.json({ matchId: match.id });
}

// GET /api/match?matchId=XXXX — get match info
export async function GET(req: NextRequest) {
  const matchId = req.nextUrl.searchParams.get('matchId');
  if (!matchId) return NextResponse.json({ error: 'matchId required' }, { status: 400 });

  const sb = serverSupabase();
  const { data, error } = await sb.from('matches').select('*').eq('id', matchId).single();
  if (error) return NextResponse.json({ error: error.message }, { status: 404 });

  return NextResponse.json(data);
}
